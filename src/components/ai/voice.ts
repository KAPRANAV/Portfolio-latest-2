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
  onUnavailable?: () => void;
  shouldKeepListening?: () => boolean;
  isManualRetry?: boolean;
  onBargeIn?: () => void;
  isSpeakingOrThinking?: () => boolean;
}

const DOMAIN_HINT_RE =
  /\b(pranav|jiya|study\s*ai|rag|chroma(?:db)?|three\.?js|mern|luminar|white\s*track|mgm|cgpa|github|linkedin|resume|portfolio|projects?|skills?|experience|education|contact)\b/i;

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

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const patterns = [
    /microsoft ana|microsoft aria|microsoft jenny|microsoft zira/i,
    /samantha|karen|tessa|victoria|moira/i,
    /google us english|google uk english female/i,
    /female|zira|heera|susan|hazel|siri/i,
  ];

  for (const re of patterns) {
    const match = voices.find((v) => v.lang.toLowerCase().startsWith('en') && re.test(v.name));
    if (match) return match;
  }

  return voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? voices[0] ?? null;
}

function pickRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const mime of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function createAIVoice() {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  const RecCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const canRecord =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  let recognition: SpeechRecInstance | null = null;
  let muted = false;
  let destroyed = false;
  let micBlocked = false;
  let whisperAvailable: boolean | null = null;

  // Persistent VAD / barge-in mic monitor (echo-cancelled, noise-suppressed).
  let micStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let vadRaf = 0;
  let activeRecorder: MediaRecorder | null = null;
  let sttAbort: AbortController | null = null;
  let monitorActive = false;

  const audioCache = new Map<string, Blob>();
  const inflight = new Map<string, Promise<Blob | null>>();
  const preloadAbort = new AbortController();
  let currentAudio: HTMLAudioElement | null = null;
  let currentAudioUrl: string | null = null;
  let synthAbort: AbortController | null = null;
  let restartTimer: number | null = null;
  let speakFallbackTimer: number | null = null;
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
  };

  const stopAudio = (): void => {
    if (synthAbort) {
      synthAbort.abort();
      synthAbort = null;
    }
    if (currentAudio) {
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

  const stopRecorder = (): void => {
    if (activeRecorder) {
      const rec = activeRecorder;
      activeRecorder = null;
      rec.ondataavailable = null;
      rec.onstop = null;
      try {
        if (rec.state !== 'inactive') rec.stop();
      } catch {
        // ignore stop race
      }
    }
  };

  const stopMicMonitor = (): void => {
    monitorActive = false;
    if (vadRaf) {
      window.cancelAnimationFrame(vadRaf);
      vadRaf = 0;
    }
    if (sttAbort) {
      sttAbort.abort();
      sttAbort = null;
    }
    stopRecorder();
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    analyser = null;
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
    if (canSpeak) window.speechSynthesis.cancel();
  };

  const setMuted = (nextMuted: boolean): void => {
    muted = nextMuted;
    if (muted) {
      stopAudio();
      if (canSpeak) window.speechSynthesis.cancel();
    }
  };

  const speakBrowserFallback = (
    text: string,
    hooks?: { onStart?: () => void; onEnd?: () => void },
  ): void => {
    const estimatedMs = Math.max(1500, Math.min(6200, text.length * 56));

    if (!canSpeak || muted) {
      lastSpeakStartedAt = performance.now();
      hooks?.onStart?.();
      speakFallbackTimer = window.setTimeout(() => {
        speakFallbackTimer = null;
        if (!destroyed) hooks?.onEnd?.();
      }, estimatedMs);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.pitch = 1.12;
    utterance.rate = 1.04;
    const voice = pickEnglishVoice();
    if (voice) utterance.voice = voice;

    let ended = false;
    const finish = (): void => {
      if (ended) return;
      ended = true;
      if (speakFallbackTimer !== null) {
        window.clearTimeout(speakFallbackTimer);
        speakFallbackTimer = null;
      }
      if (!destroyed) hooks?.onEnd?.();
    };

    utterance.onstart = () => {
      lastSpeakStartedAt = performance.now();
      if (!destroyed) hooks?.onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    speakFallbackTimer = window.setTimeout(finish, estimatedMs + 2600);

    try {
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(utterance);
    } catch {
      finish();
    }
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
    const finish = (): void => {
      if (ended) return;
      ended = true;
      stopAudio();
      if (!destroyed) hooks?.onEnd?.();
    };

    audio.onplay = () => {
      lastSpeakStartedAt = performance.now();
      if (!destroyed) hooks?.onStart?.();
    };
    audio.onended = finish;
    audio.onerror = finish;

    audio.play().catch(() => {
      stopAudio();
      speakBrowserFallback(fallbackText, hooks);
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
      speakBrowserFallback(payload.en, hooks);
      return;
    }

    const ac = new AbortController();
    synthAbort = ac;

    // 1. Pre-rendered Kokoro clip (instant, 0 ms synthesis).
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
          speakBrowserFallback(payload.en, hooks);
          return;
        }
        audioCache.set(key, blob);
        playBlob(blob, payload.en, hooks);
      });
      return;
    }

    // 2. Dynamic neural TTS via /api/tts (local Kokoro -> cloud Groq Orpheus).
    const key = `tts:${payload.en}`;
    const cached = audioCache.get(key);
    if (cached) {
      synthAbort = null;
      playBlob(cached, payload.en, hooks);
      return;
    }

    void fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: payload.en }),
      signal: ac.signal,
    })
      .then((res) => (res.ok ? res.blob() : null))
      .catch(() => null)
      .then((blob) => {
        if (destroyed || synthAbort !== ac) return;
        synthAbort = null;
        if (!blob) {
          speakBrowserFallback(payload.en, hooks);
          return;
        }
        audioCache.set(key, blob);
        playBlob(blob, payload.en, hooks);
      });
  };

  // Fallback browser Web Speech API when Whisper /api/stt isn't available.
  const startWebSpeechFallback = (opts: ListenOptions): void => {
    if (!RecCtor || destroyed || micBlocked) {
      opts.onListeningState?.(false);
      opts.onUnavailable?.();
      return;
    }
    if (recognition) {
      const prev = recognition;
      recognition = null;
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
        flushTimer = window.setTimeout(commitTranscript, 520);
      } else if (preview) {
        flushTimer = window.setTimeout(commitTranscript, 1150);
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
        opts.onUnavailable?.();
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
      opts.onInterim?.('');
      if (opts.shouldKeepListening?.()) {
        restartTimer = window.setTimeout(() => {
          if (!destroyed && opts.shouldKeepListening?.()) {
            startWebSpeechFallback(opts);
          }
        }, 160);
      }
    };

    try {
      recognition = rec;
      rec.start();
    } catch {
      recognition = null;
      opts.onListeningState?.(false);
      opts.onUnavailable?.();
    }
  };

  /**
   * Persistent echo-cancelled microphone monitor supporting:
   * - Accurate Groq Whisper Large v3 Turbo transcription via /api/stt
   * - Instant hands-free barge-in interruption while Jiya is speaking or thinking
   * - Automatic fallback to browser Web Speech API if /api/stt is unavailable
   */
  const startListening = (opts: ListenOptions): void => {
    if (opts.isManualRetry) micBlocked = false;
    if (destroyed || micBlocked) {
      opts.onListeningState?.(false);
      opts.onUnavailable?.();
      return;
    }

    if (!canRecord || whisperAvailable === false) {
      startWebSpeechFallback(opts);
      return;
    }

    if (monitorActive && micStream && analyser) {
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
      .then((stream) => {
        if (destroyed || !monitorActive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStream = stream;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const src = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);

        const samples = new Float32Array(analyser.fftSize);
        const mime = pickRecorderMime();
        let noiseFloor = 0.012;
        let isRecording = false;
        let speechStartAt = 0;
        let lastVoiceAt = 0;
        let bargeInStartAt = 0;
        let transcribing = false;
        let chunks: Blob[] = [];

        // Lightweight live-caption preview (runs alongside accurate Whisper recording).
        let previewRec: SpeechRecInstance | null = null;
        const stopPreview = () => {
          if (previewRec) {
            const pr = previewRec;
            previewRec = null;
            pr.onresult = null;
            pr.onend = null;
            pr.onerror = null;
            try {
              pr.abort();
            } catch {
              // ignore
            }
          }
        };
        const startPreview = () => {
          if (!RecCtor || previewRec || destroyed || !monitorActive) return;
          try {
            const pr = new RecCtor();
            pr.lang = getPreferredSpeechLang();
            pr.continuous = true;
            pr.interimResults = true;
            pr.maxAlternatives = 1;
            pr.onresult = (ev) => {
              if (!monitorActive || destroyed || !isRecording) {
                stopPreview();
                return;
              }
              let live = '';
              for (let i = 0; i < ev.results.length; i++) {
                const txt = ev.results[i]?.[0]?.transcript?.trim();
                if (txt) live += `${txt} `;
              }
              const cleaned = normalizeTranscript(live.trim());
              if (cleaned && isRecording) opts.onInterim?.(cleaned);
            };
            pr.onerror = () => {
              stopPreview();
            };
            pr.onend = () => {
              if (previewRec === pr) previewRec = null;
            };
            previewRec = pr;
            pr.start();
          } catch {
            previewRec = null;
          }
        };

        opts.onListeningState?.(true);

        const beginRecording = (now: number) => {
          if (isRecording || transcribing || !micStream || !monitorActive) return;
          try {
            chunks = [];
            const rec = mime
              ? new MediaRecorder(micStream, { mimeType: mime })
              : new MediaRecorder(micStream);
            activeRecorder = rec;
            isRecording = true;
            speechStartAt = now;
            lastVoiceAt = now;
            opts.onInterim?.('Listening…');
            startPreview();

            rec.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) chunks.push(ev.data);
            };

            rec.onstop = () => {
              stopPreview();
              if (activeRecorder === rec) activeRecorder = null;
              isRecording = false;
              const blob = new Blob(chunks, { type: mime || 'audio/webm' });
              chunks = [];

              if (destroyed || !monitorActive || blob.size < 1800) {
                opts.onInterim?.('');
                return;
              }

              transcribing = true;
              const ac = new AbortController();
              sttAbort = ac;

              void fetch('/api/stt', {
                method: 'POST',
                headers: { 'Content-Type': blob.type || 'audio/webm' },
                body: blob,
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
                  transcribing = false;
                  if (destroyed || !monitorActive) return;
                  const cleaned = normalizeTranscript(data?.text || '');
                  // Filter common Whisper silence hallucinations.
                  if (
                    cleaned.length >= 2 &&
                    !/^(thank you\.?|thanks for watching\.?|you\.?|\.+)$/i.test(cleaned)
                  ) {
                    opts.onInterim?.(cleaned);
                    opts.onTranscript(cleaned);
                  } else {
                    opts.onInterim?.('');
                  }
                });
            };

            rec.start(80);
          } catch {
            stopPreview();
            isRecording = false;
            whisperAvailable = false;
            stopMicMonitor();
            startWebSpeechFallback(opts);
          }
        };

        const tick = () => {
          if (destroyed || !monitorActive || !analyser) return;
          vadRaf = window.requestAnimationFrame(tick);

          analyser.getFloatTimeDomainData(samples);
          let sum = 0;
          for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
          const rms = Math.sqrt(sum / samples.length);
          const now = performance.now();
          const aiBusy = Boolean(opts.isSpeakingOrThinking?.());

          // Slowly track ambient noise floor when quiet.
          if (!isRecording && !aiBusy) {
            noiseFloor = noiseFloor * 0.96 + Math.min(rms, 0.04) * 0.04;
          }

          const normalThreshold = Math.max(0.025, noiseFloor * 2.4);
          const bargeThreshold = Math.max(0.032, noiseFloor * 2.8);

          if (aiBusy) {
            // Short grace window prevents speaker onset pops while letting normal speech interrupt immediately.
            if (now - lastSpeakStartedAt < 220) {
              bargeInStartAt = 0;
              return;
            }
            if (rms > bargeThreshold) {
              if (!bargeInStartAt) bargeInStartAt = now;
              if (now - bargeInStartAt >= 115) {
                bargeInStartAt = 0;
                if (sttAbort) {
                  sttAbort.abort();
                  sttAbort = null;
                }
                stopPreview();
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
            if (rms > normalThreshold && !transcribing) {
              beginRecording(now);
            }
          } else {
            if (rms > normalThreshold * 0.8) {
              lastVoiceAt = now;
            }
            const elapsed = now - speechStartAt;
            const silence = now - lastVoiceAt;
            if ((elapsed > 340 && silence > 340) || elapsed > 8000) {
              try {
                if (activeRecorder && activeRecorder.state !== 'inactive') {
                  activeRecorder.stop();
                }
              } catch {
                isRecording = false;
              }
            }
          }
        };

        vadRaf = window.requestAnimationFrame(tick);
      })
      .catch((err) => {
        monitorActive = false;
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'NotFoundError') {
          micBlocked = true;
          opts.onListeningState?.(false);
          opts.onUnavailable?.();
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
    audioCache.clear();
    inflight.clear();
  };

  return {
    speak,
    preload,
    stopSpeaking,
    startListening,
    stopListening,
    setMuted,
    dispose,
  };
}
