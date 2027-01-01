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

async function primeMicrophone(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'NotFoundError') {
      return false;
    }
    return true;
  }
}

type SpeechRecCtor = new () => SpeechRecInstance;

export interface SpeakPayload {
  en: string;
  audioUrl?: string;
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

export function createAIVoice() {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  const RecCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  let recognition: SpeechRecInstance | null = null;
  let muted = false;
  let destroyed = false;
  let micBlocked = false;
  let micPrimed = false;
  const audioCache = new Map<string, Blob>();
  const inflight = new Map<string, Promise<Blob | null>>();
  const preloadAbort = new AbortController();
  let currentAudio: HTMLAudioElement | null = null;
  let currentAudioUrl: string | null = null;
  let synthAbort: AbortController | null = null;
  let restartTimer: number | null = null;
  let speakFallbackTimer: number | null = null;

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
    const estimatedMs = Math.max(1600, Math.min(6200, text.length * 58));

    if (!canSpeak || muted) {
      hooks?.onStart?.();
      speakFallbackTimer = window.setTimeout(() => {
        speakFallbackTimer = null;
        if (!destroyed) hooks?.onEnd?.();
      }, estimatedMs);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.pitch = 1.15;
    utterance.rate = 1.02;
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

    // 2. Dynamic Kokoro TTS via /api/tts for Grok AI replies outside the portfolio.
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

  const startListening = (
    onTranscript: (text: string) => void,
    onListeningState?: (listening: boolean) => void,
    shouldKeepListening?: () => boolean,
    isManualRetry = false,
    onUnavailable?: () => void,
    onInterim?: (text: string) => void,
  ): void => {
    if (isManualRetry) micBlocked = false;
    if (destroyed || !RecCtor || micBlocked) {
      onListeningState?.(false);
      onUnavailable?.();
      return;
    }
    stopListening();

    const beginSession = () => {
      if (destroyed || micBlocked || (shouldKeepListening && !shouldKeepListening())) {
        onListeningState?.(false);
        return;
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
        const raw = `${finalChunks} ${lastInterim}`.trim();
        const cleaned = normalizeTranscript(raw);
        if (cleaned.length < 2) {
          finalChunks = '';
          lastInterim = '';
          return;
        }
        committed = true;
        onInterim?.('');
        stopListening();
        onListeningState?.(false);
        onTranscript(cleaned);
      };

      rec.onstart = () => {
        if (!destroyed) {
          onInterim?.('');
          onListeningState?.(true);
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
        if (preview) onInterim?.(preview);

        // Fast end-of-speech detection while still tolerating brief pauses.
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
          onInterim?.('');
          onListeningState?.(false);
          onUnavailable?.();
          return;
        }
        if (err === 'aborted') {
          onInterim?.('');
          onListeningState?.(false);
        }
      };

      rec.onend = () => {
        clearFlush();
        if (recognition === rec) recognition = null;
        if (destroyed || committed || micBlocked || fatalError) {
          onInterim?.('');
          onListeningState?.(false);
          return;
        }
        if (`${finalChunks} ${lastInterim}`.trim().length >= 2) {
          commitTranscript();
          return;
        }
        onInterim?.('');
        if (shouldKeepListening?.()) {
          restartTimer = window.setTimeout(() => {
            if (!destroyed && shouldKeepListening?.()) {
              startListening(
                onTranscript,
                onListeningState,
                shouldKeepListening,
                false,
                onUnavailable,
                onInterim,
              );
            }
          }, 140);
        } else {
          onListeningState?.(false);
        }
      };

      try {
        recognition = rec;
        rec.start();
      } catch {
        recognition = null;
        onInterim?.('');
        onListeningState?.(false);
        onUnavailable?.();
      }
    };

    if (isManualRetry && !micPrimed) {
      void primeMicrophone().then((ok) => {
        if (!ok) {
          micBlocked = true;
          onInterim?.('');
          onListeningState?.(false);
          onUnavailable?.();
          return;
        }
        micPrimed = true;
        beginSession();
      });
    } else {
      beginSession();
    }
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
