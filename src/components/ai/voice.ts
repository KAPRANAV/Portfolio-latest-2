import { disposeKokoro, preloadKokoro, synthesizeKokoro } from './kokoroClient';

interface SpeechRecAlternative {
  transcript: string;
  confidence?: number;
}

interface SpeechRecResultItem {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecAlternative;
}

interface SpeechRecEvent {
  resultIndex?: number;
  results: {
    length: number;
    [index: number]: SpeechRecResultItem;
  };
}

interface SpeechRecInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecCtor = new () => SpeechRecInstance;

export interface SpeakPayload {
  en: string;
  audioUrl?: string;
}

export interface ListenOptions {
  onTranscript: (text: string) => void;
  onListeningState?: (listening: boolean) => void;
  onInterim?: (text: string) => void;
  onUnavailable?: (reason?: string) => void;
  shouldKeepListening?: () => boolean;
  isManualRetry?: boolean;
  onBargeIn?: () => void;
  isSpeakingOrThinking?: () => boolean;
}

const TARGET_SAMPLE_RATE = 16000;
const PRE_ROLL_SEC = 0.48;
const VAD_INTERVAL_MS = 40;
const ONSET_HOLD_MS = 75;
const SILENCE_END_MS = 900;
const MIN_UTTERANCE_MS = 240;
const MAX_UTTERANCE_MS = 15000;
const BARGE_GRACE_MS = 360;
const BARGE_HOLD_MS = 220;
const STT_TIMEOUT_MS = 12000;
const MAX_FALLBACK_ERRORS = 4;

const DOMAIN_HINT_RE =
  /\b(pranav|jiya|study\s*ai|rag|chroma(?:db)?|three\.?js|mern|luminar|white\s*track|mgm|cgpa|github|linkedin|resume|portfolio|projects?|skills?|experience|education|contact)\b/i;

const HALLUCINATION_RE =
  /^(?:thanks? for watching\.?|please subscribe\.?|subscribe\.?|subtitles? by .*|amara\.org.*|mbc.*|\[.*?\]|\(.*?\)|\.+)$/i;

const PCM_WORKLET_CODE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      const copy = new Float32Array(input[0].length);
      copy.set(input[0]);
      this.port.postMessage(copy, [copy.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
`;

function normalizeTranscript(raw: string): string {
  return raw
    .replace(/\bstudy\s*(?:a\s*i|eye|ay)\b/gi, 'StudyAI')
    .replace(/\bchroma\s*(?:d\s*b|tv|deep)\b/gi, 'ChromaDB')
    .replace(/\b(?:three|3)\s*\.?\s*j\s*s\b/gi, 'Three.js')
    .replace(/\b(?:pranab|pranav's|pronov|pranaav)\b/gi, (m) =>
      m.toLowerCase().endsWith("'s") ? "Pranav's" : 'Pranav',
    )
    .replace(/\b(?:giya|jia|ji\s*ya)\b/gi, 'Jiya')
    .replace(/\b(?:mearn|merm)\b/gi, 'MERN')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickBestAlternative(item: SpeechRecResultItem): { text: string; confidence: number } {
  let bestText = '';
  let bestScore = -1;
  let bestConf = 1;

  for (let i = 0; i < item.length; i++) {
    const alt = item[i];
    const text = alt?.transcript?.trim();
    if (!text) continue;
    const conf = typeof alt.confidence === 'number' && alt.confidence > 0 ? alt.confidence : 0.65 - i * 0.08;
    const domainBonus = DOMAIN_HINT_RE.test(normalizeTranscript(text)) ? 0.25 : 0;
    const score = conf + domainBonus;
    if (score > bestScore) {
      bestScore = score;
      bestText = text;
      bestConf = typeof alt.confidence === 'number' ? alt.confidence : 0;
    }
  }

  return { text: bestText, confidence: bestConf };
}

function getPreferredSpeechLang(): string {
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en')) {
    return navigator.language;
  }
  return 'en-US';
}

function downsampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === TARGET_SAMPLE_RATE) return input;
  const ratio = inputRate / TARGET_SAMPLE_RATE;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);

  // Box-average downsampling reduces aliasing noise before Whisper ingestion.
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    out[i] = count > 0 ? sum / count : input[start] ?? 0;
  }
  return out;
}

function encodeNormalizedWav(chunks: Float32Array[], sampleRate: number): Blob | null {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  if (totalLen < sampleRate * 0.2) return null;

  const merged = new Float32Array(totalLen);
  let writePos = 0;
  let peak = 0;
  let sumSq = 0;
  for (const c of chunks) {
    merged.set(c, writePos);
    writePos += c.length;
    for (let i = 0; i < c.length; i++) {
      const v = c[i];
      const av = Math.abs(v);
      if (av > peak) peak = av;
      sumSq += v * v;
    }
  }

  const rms = Math.sqrt(sumSq / totalLen);
  if (peak < 0.012 || rms < 0.002) return null;

  // Trim excess dead air while preserving a 180 ms cushion around spoken words.
  const trimThresh = Math.max(0.008, peak * 0.035);
  let start = 0;
  let end = totalLen;
  while (start < end && Math.abs(merged[start]) < trimThresh) start++;
  while (end > start && Math.abs(merged[end - 1]) < trimThresh) end--;
  if (end - start < sampleRate * 0.12) return null;

  const pad = Math.floor(sampleRate * 0.18);
  start = Math.max(0, start - pad);
  end = Math.min(totalLen, end + pad);

  const trimmed = merged.subarray(start, end);
  const pcm16k = downsampleTo16k(trimmed, sampleRate);

  // Boost quiet laptop mics toward -2.1 dBFS, capped so noise floors aren't blown up.
  let outPeak = 0;
  for (let i = 0; i < pcm16k.length; i++) {
    const a = Math.abs(pcm16k[i]);
    if (a > outPeak) outPeak = a;
  }
  const gain = outPeak > 1e-4 ? Math.min(8.0, 0.78 / outPeak) : 1;

  const buffer = new ArrayBuffer(44 + pcm16k.length * 2);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcm16k.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, TARGET_SAMPLE_RATE, true);
  view.setUint32(28, TARGET_SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcm16k.length * 2, true);

  let off = 44;
  for (let i = 0; i < pcm16k.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm16k[i] * gain));
    view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    off += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function createAIVoice() {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  const RecCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
  const canUseWorklet =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof AudioWorkletNode !== 'undefined';

  let recognition: SpeechRecInstance | null = null;
  let muted = false;
  let destroyed = false;
  let micBlocked = false;
  let whisperAvailable: boolean | null = null;
  let fallbackErrors = 0;

  let micStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let highPass: BiquadFilterNode | null = null;
  let lowPass: BiquadFilterNode | null = null;
  let analyser: AnalyserNode | null = null;
  let workletNode: AudioWorkletNode | null = null;
  let silentGain: GainNode | null = null;
  let vadTimer: number | null = null;
  let sttAbort: AbortController | null = null;
  let sttTimeout: number | null = null;
  let monitorActive = false;

  const audioCache = new Map<string, Blob>();
  const inflight = new Map<string, Promise<Blob | null>>();
  const preloadAbort = new AbortController();
  let currentAudio: HTMLAudioElement | null = null;
  let currentAudioUrl: string | null = null;
  let synthAbort: AbortController | null = null;
  let restartTimer: number | null = null;
  let speakFallbackTimer: number | null = null;
  let playSafetyTimer: number | null = null;
  let lastSpeakStartedAt = 0;

  const clearTimers = (): void => {
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (speakFallbackTimer !== null) {
      window.clearTimeout(speakFallbackTimer);
      speakFallbackTimer = null;
    }
    if (playSafetyTimer !== null) {
      window.clearTimeout(playSafetyTimer);
      playSafetyTimer = null;
    }
    if (sttTimeout !== null) {
      window.clearTimeout(sttTimeout);
      sttTimeout = null;
    }
  };

  const stopAudio = (): void => {
    if (synthAbort) {
      synthAbort.abort();
      synthAbort = null;
    }
    if (playSafetyTimer !== null) {
      window.clearTimeout(playSafetyTimer);
      playSafetyTimer = null;
    }
    if (currentAudio) {
      currentAudio.onplay = null;
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio = null;
    }
    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
      currentAudioUrl = null;
    }
  };

  const abortStt = (): void => {
    if (sttTimeout !== null) {
      window.clearTimeout(sttTimeout);
      sttTimeout = null;
    }
    if (sttAbort) {
      sttAbort.abort();
      sttAbort = null;
    }
  };

  const stopMicMonitor = (): void => {
    monitorActive = false;
    if (vadTimer !== null) {
      window.clearInterval(vadTimer);
      vadTimer = null;
    }
    abortStt();
    if (workletNode) {
      workletNode.port.onmessage = null;
      workletNode.disconnect();
      workletNode = null;
    }
    if (silentGain) {
      silentGain.disconnect();
      silentGain = null;
    }
    if (lowPass) {
      lowPass.disconnect();
      lowPass = null;
    }
    if (highPass) {
      highPass.disconnect();
      highPass = null;
    }
    if (sourceNode) {
      sourceNode.disconnect();
      sourceNode = null;
    }
    analyser = null;
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
  };

  const stopListening = (): void => {
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (recognition) {
      const r = recognition;
      recognition = null;
      r.onstart = null;
      r.onresult = null;
      r.onend = null;
      r.onerror = null;
      try {
        r.abort();
      } catch {
        // ignore abort race
      }
    }
    stopMicMonitor();
  };

  const stopSpeaking = (): void => {
    if (speakFallbackTimer !== null) {
      window.clearTimeout(speakFallbackTimer);
      speakFallbackTimer = null;
    }
    stopAudio();
  };

  const setMuted = (nextMuted: boolean): void => {
    muted = nextMuted;
    if (muted) stopAudio();
  };

  // Never fall back to the OS/browser system voice — show synced captions silently if neural audio is unavailable.
  const playSilentCaption = (
    text: string,
    hooks?: { onStart?: () => void; onEnd?: () => void },
  ): void => {
    const estimatedMs = Math.max(1500, Math.min(5600, text.length * 52));
    lastSpeakStartedAt = performance.now();
    hooks?.onStart?.();
    speakFallbackTimer = window.setTimeout(() => {
      speakFallbackTimer = null;
      if (!destroyed) hooks?.onEnd?.();
    }, estimatedMs);
  };

  const playBlob = (
    blob: Blob,
    fallbackText: string,
    hooks?: { onStart?: () => void; onEnd?: () => void },
  ): void => {
    const url = URL.createObjectURL(blob);
    currentAudioUrl = url;
    const audio = new Audio(url);
    currentAudio = audio;

    let ended = false;
    let started = false;
    const finish = (): void => {
      if (ended) return;
      ended = true;
      stopAudio();
      if (!destroyed) hooks?.onEnd?.();
    };

    // Guard against stalled media decoders leaving speakingUI stuck indefinitely.
    playSafetyTimer = window.setTimeout(() => {
      playSafetyTimer = null;
      if (!started && !ended) {
        stopAudio();
        playSilentCaption(fallbackText, hooks);
      } else if (!ended) {
        finish();
      }
    }, Math.max(6000, Math.min(20000, fallbackText.length * 110 + 4000)));

    audio.onplay = () => {
      started = true;
      lastSpeakStartedAt = performance.now();
      if (!destroyed) hooks?.onStart?.();
    };
    audio.onended = finish;
    audio.onerror = finish;

    audio.play().catch(() => {
      if (ended) return;
      ended = true;
      stopAudio();
      playSilentCaption(fallbackText, hooks);
    });
  };

  const preload = (audioUrl: string): void => {
    if (destroyed || !audioUrl) return;
    const key = `clip:${audioUrl}`;
    if (audioCache.has(key) || inflight.has(key)) return;
    const task = fetch(audioUrl, { signal: preloadAbort.signal })
      .then((res) => (res.ok ? res.blob() : null))
      .catch(() => null)
      .then((blob) => {
        inflight.delete(key);
        if (blob && !destroyed) audioCache.set(key, blob);
        return blob;
      });
    inflight.set(key, task);
  };

  const speak = (
    payload: SpeakPayload,
    hooks?: { onStart?: () => void; onEnd?: () => void },
  ): void => {
    if (destroyed) return;
    stopSpeaking();

    if (muted) {
      playSilentCaption(payload.en, hooks);
      return;
    }

    const ac = new AbortController();
    synthAbort = ac;

    if (payload.audioUrl) {
      const key = `clip:${payload.audioUrl}`;
      const cached = audioCache.get(key);
      if (cached) {
        synthAbort = null;
        playBlob(cached, payload.en, hooks);
        return;
      }

      const task =
        inflight.get(key) ??
        fetch(payload.audioUrl, { signal: ac.signal })
          .then((res) => (res.ok ? res.blob() : null))
          .catch(() => null);

      void task.then((blob) => {
        if (destroyed || synthAbort !== ac) return;
        synthAbort = null;
        if (!blob) {
          playSilentCaption(payload.en, hooks);
          return;
        }
        audioCache.set(key, blob);
        playBlob(blob, payload.en, hooks);
      });
      return;
    }

    const key = `tts:${payload.en}`;
    const cached = audioCache.get(key);
    if (cached) {
      synthAbort = null;
      playBlob(cached, payload.en, hooks);
      return;
    }

    // Runs off the main thread in kokoroWorker.ts with timeout + abort support.
    void synthesizeKokoro(payload.en, ac.signal).then((blob) => {
      if (destroyed || synthAbort !== ac) return;
      synthAbort = null;
      if (!blob) {
        playSilentCaption(payload.en, hooks);
        return;
      }
      audioCache.set(key, blob);
      playBlob(blob, payload.en, hooks);
    });
  };

  // Fallback Web Speech API when Whisper /api/stt or AudioWorklet isn't available.
  const startWebSpeechFallback = (opts: ListenOptions): void => {
    if (!RecCtor || destroyed || micBlocked) {
      opts.onListeningState?.(false);
      opts.onUnavailable?.('Speech recognition unavailable');
      return;
    }
    if (recognition) {
      const prev = recognition;
      recognition = null;
      prev.onstart = null;
      prev.onresult = null;
      prev.onend = null;
      prev.onerror = null;
      try {
        prev.abort();
      } catch {
        // ignore
      }
    }

    const rec = new RecCtor();
    rec.lang = getPreferredSpeechLang();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 5;

    let committed = false;
    let fatalError = false;
    let finalChunks = '';
    let lastInterim = '';
    let flushTimer: number | null = null;

    const clearFlush = () => {
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
        flushTimer = null;
      }
    };

    const commitTranscript = () => {
      clearFlush();
      if (committed || destroyed || recognition !== rec) return;
      const cleaned = normalizeTranscript(`${finalChunks} ${lastInterim}`.trim());
      if (cleaned.length < 2) {
        finalChunks = '';
        lastInterim = '';
        return;
      }
      committed = true;
      fallbackErrors = 0;
      opts.onInterim?.('');
      opts.onListeningState?.(false);
      try {
        rec.abort();
      } catch {
        // ignore
      }
      opts.onTranscript(cleaned);
    };

    rec.onstart = () => {
      if (!destroyed) {
        opts.onInterim?.('');
        opts.onListeningState?.(true);
      }
    };

    rec.onresult = (event) => {
      clearFlush();
      fallbackErrors = 0;
      let nextFinal = '';
      let nextInterim = '';

      for (let i = 0; i < event.results.length; i++) {
        const item = event.results[i];
        if (!item || !item.length) continue;
        if (item.isFinal) {
          const best = pickBestAlternative(item);
          if (best.text && (best.confidence === 0 || best.confidence >= 0.25)) {
            nextFinal += `${best.text} `;
          }
        } else {
          const partial = item[0]?.transcript?.trim();
          if (partial) nextInterim += `${partial} `;
        }
      }

      finalChunks = nextFinal.trim();
      lastInterim = nextInterim.trim();
      const preview = normalizeTranscript(`${finalChunks} ${lastInterim}`.trim());
      if (preview) opts.onInterim?.(preview);

      if (finalChunks && !lastInterim) {
        flushTimer = window.setTimeout(commitTranscript, 750);
      } else if (preview) {
        flushTimer = window.setTimeout(commitTranscript, 1100);
      }
    };

    rec.onerror = (event) => {
      clearFlush();
      const err = event?.error;
      if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
        micBlocked = true;
        fatalError = true;
        opts.onInterim?.('');
        opts.onListeningState?.(false);
        opts.onUnavailable?.('Microphone permission denied');
        return;
      }
      if (err && err !== 'no-speech' && err !== 'aborted') {
        fallbackErrors++;
      }
    };

    rec.onend = () => {
      clearFlush();
      if (recognition === rec) recognition = null;
      if (destroyed || committed || micBlocked || fatalError) {
        opts.onListeningState?.(false);
        return;
      }
      if (`${finalChunks} ${lastInterim}`.trim().length >= 2) {
        commitTranscript();
        return;
      }
      if (fallbackErrors >= MAX_FALLBACK_ERRORS) {
        opts.onInterim?.('');
        opts.onListeningState?.(false);
        opts.onUnavailable?.('Voice service unavailable');
        return;
      }
      opts.onInterim?.('');
      if (opts.shouldKeepListening?.()) {
        const delay = Math.min(2400, 300 * Math.pow(2, fallbackErrors));
        restartTimer = window.setTimeout(() => {
          if (!destroyed && opts.shouldKeepListening?.()) {
            startWebSpeechFallback(opts);
          }
        }, delay);
      }
    };

    try {
      recognition = rec;
      rec.start();
    } catch {
      recognition = null;
      opts.onListeningState?.(false);
      opts.onUnavailable?.('Speech recognition failed to start');
    }
  };

  /**
   * Persistent echo-cancelled 16 kHz PCM WAV voice monitor:
   * - True 480 ms pre-roll ring buffer (zero clipped first words)
   * - Speech-band filtered adaptive VAD (ignores fan hum & keyboard clicks)
   * - Natural 900 ms end-of-speech pause (no mid-sentence cutoffs)
   * - Zero SpeechRecognition conflict, 12 s /api/stt timeout, clean barge-in
   */
  const startListening = (opts: ListenOptions): void => {
    if (opts.isManualRetry) {
      micBlocked = false;
      fallbackErrors = 0;
    }
    if (destroyed || micBlocked) {
      opts.onListeningState?.(false);
      opts.onUnavailable?.('Microphone blocked');
      return;
    }

    if (!canUseWorklet || whisperAvailable === false) {
      startWebSpeechFallback(opts);
      return;
    }

    if (monitorActive && micStream && analyser) {
      if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      opts.onListeningState?.(true);
      return;
    }

    stopListening();
    monitorActive = true;

    void navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })
      .then(async (stream) => {
        if (destroyed || !monitorActive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStream = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtx = ctx;
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }

        const workletBlobUrl = URL.createObjectURL(
          new Blob([PCM_WORKLET_CODE], { type: 'application/javascript' }),
        );
        try {
          await ctx.audioWorklet.addModule(workletBlobUrl);
        } finally {
          URL.revokeObjectURL(workletBlobUrl);
        }

        if (destroyed || !monitorActive || audioCtx !== ctx) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const src = ctx.createMediaStreamSource(stream);
        sourceNode = src;

        // Speech-band analysis branch so low-frequency rumble & high hiss don't fool VAD.
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 85;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3800;
        const nodeAnalyser = ctx.createAnalyser();
        nodeAnalyser.fftSize = 512;
        src.connect(hp);
        hp.connect(lp);
        lp.connect(nodeAnalyser);
        highPass = hp;
        lowPass = lp;
        analyser = nodeAnalyser;

        const captureNode = new AudioWorkletNode(ctx, 'pcm-capture-processor', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          channelCount: 1,
        });
        const muteOut = ctx.createGain();
        muteOut.gain.value = 0;
        src.connect(captureNode);
        captureNode.connect(muteOut);
        muteOut.connect(ctx.destination);
        workletNode = captureNode;
        silentGain = muteOut;

        const preRollMaxSamples = Math.round(ctx.sampleRate * PRE_ROLL_SEC);
        const preRollChunks: Float32Array[] = [];
        let preRollSamples = 0;
        let capturedChunks: Float32Array[] = [];

        const samples = new Float32Array(nodeAnalyser.fftSize);
        let noiseFloor = 0.01;
        let isRecording = false;
        let onsetStartAt = 0;
        let speechStartAt = 0;
        let lastVoiceAt = 0;
        let bargeInStartAt = 0;
        let transcribing = false;

        captureNode.port.onmessage = (ev: MessageEvent<Float32Array>) => {
          const chunk = ev.data;
          if (!chunk || !monitorActive) return;

          if (isRecording) {
            capturedChunks.push(chunk);
            return;
          }

          preRollChunks.push(chunk);
          preRollSamples += chunk.length;
          while (preRollSamples > preRollMaxSamples && preRollChunks.length > 1) {
            const removed = preRollChunks.shift();
            if (removed) preRollSamples -= removed.length;
          }
        };

        const submitUtterance = (chunksToSend: Float32Array[]) => {
          const wav = encodeNormalizedWav(chunksToSend, ctx.sampleRate);
          if (!wav) {
            opts.onInterim?.('');
            return;
          }

          transcribing = true;
          opts.onInterim?.('Transcribing…');
          abortStt();
          const ac = new AbortController();
          sttAbort = ac;
          sttTimeout = window.setTimeout(() => {
            sttTimeout = null;
            ac.abort();
          }, STT_TIMEOUT_MS);

          void fetch('/api/stt', {
            method: 'POST',
            headers: { 'Content-Type': 'audio/wav' },
            body: wav,
            signal: ac.signal,
          })
            .then(async (res) => {
              if (res.status === 404 || res.status === 503) {
                whisperAvailable = false;
                stopMicMonitor();
                startWebSpeechFallback(opts);
                return null;
              }
              if (!res.ok) return null;
              return (await res.json()) as { text?: string };
            })
            .catch(() => null)
            .then((data) => {
              if (sttAbort === ac) sttAbort = null;
              if (sttTimeout !== null) {
                window.clearTimeout(sttTimeout);
                sttTimeout = null;
              }
              transcribing = false;
              if (destroyed || !monitorActive) return;
              const cleaned = normalizeTranscript(data?.text || '');
              if (cleaned.length >= 2 && !HALLUCINATION_RE.test(cleaned)) {
                opts.onInterim?.(cleaned);
                opts.onTranscript(cleaned);
              } else {
                opts.onInterim?.('');
              }
            });
        };

        const beginRecording = (now: number) => {
          if (isRecording || transcribing || !monitorActive) return;
          isRecording = true;
          onsetStartAt = 0;
          speechStartAt = now;
          lastVoiceAt = now;
          capturedChunks = preRollChunks.slice();
          preRollChunks.length = 0;
          preRollSamples = 0;
          opts.onInterim?.('Hearing you…');
        };

        const finishRecording = () => {
          if (!isRecording) return;
          isRecording = false;
          const chunksToSend = capturedChunks;
          capturedChunks = [];
          submitUtterance(chunksToSend);
        };

        opts.onListeningState?.(true);

        vadTimer = window.setInterval(() => {
          if (destroyed || !monitorActive || !analyser) return;
          if (document.hidden) return;
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
            return;
          }

          analyser.getFloatTimeDomainData(samples);
          let sum = 0;
          for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
          const rms = Math.sqrt(sum / samples.length);
          const now = performance.now();
          const aiBusy = Boolean(opts.isSpeakingOrThinking?.());

          if (!isRecording && !aiBusy && rms < 0.04) {
            noiseFloor = Math.max(0.004, Math.min(0.028, noiseFloor * 0.96 + rms * 0.04));
          }

          const startThreshold = Math.max(0.015, noiseFloor * 2.5);
          const holdThreshold = Math.max(0.01, noiseFloor * 1.65);
          const bargeThreshold = Math.max(0.034, noiseFloor * 3.4);

          if (aiBusy) {
            if (now - lastSpeakStartedAt < BARGE_GRACE_MS) {
              bargeInStartAt = 0;
              return;
            }
            if (rms > bargeThreshold) {
              if (!bargeInStartAt) bargeInStartAt = now;
              if (now - bargeInStartAt >= BARGE_HOLD_MS) {
                bargeInStartAt = 0;
                abortStt();
                transcribing = false;
                stopSpeaking();
                opts.onBargeIn?.();
                beginRecording(now);
              }
            } else {
              bargeInStartAt = 0;
            }
            return;
          }

          bargeInStartAt = 0;
          if (!isRecording) {
            if (transcribing) return;
            if (rms > startThreshold) {
              if (!onsetStartAt) onsetStartAt = now;
              if (now - onsetStartAt >= ONSET_HOLD_MS) {
                beginRecording(now);
              }
            } else {
              onsetStartAt = 0;
            }
          } else {
            if (rms > holdThreshold) {
              lastVoiceAt = now;
            }
            const elapsed = now - speechStartAt;
            const silence = now - lastVoiceAt;
            if ((elapsed >= MIN_UTTERANCE_MS && silence >= SILENCE_END_MS) || elapsed >= MAX_UTTERANCE_MS) {
              finishRecording();
            }
          }
        }, VAD_INTERVAL_MS);
      })
      .catch((err) => {
        stopMicMonitor();
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'NotFoundError') {
          micBlocked = true;
          opts.onListeningState?.(false);
          opts.onUnavailable?.('Microphone permission denied');
          return;
        }
        startWebSpeechFallback(opts);
      });
  };

  const dispose = (): void => {
    destroyed = true;
    preloadAbort.abort();
    clearTimers();
    stopListening();
    stopSpeaking();
    disposeKokoro();
    audioCache.clear();
    inflight.clear();
  };

  return {
    speak,
    preload,
    preloadNeuralVoice: preloadKokoro,
    stopSpeaking,
    startListening,
    stopListening,
    setMuted,
    dispose,
  };
}
