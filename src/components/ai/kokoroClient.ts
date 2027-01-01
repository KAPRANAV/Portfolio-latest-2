const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const KOKORO_VOICE = 'af_heart';
const KOKORO_SPEED = 1.04;

interface KokoroAudioResult {
  audio: Float32Array;
  sampling_rate: number;
}

interface KokoroInstance {
  generate: (text: string, opts: { voice: string; speed?: number }) => Promise<KokoroAudioResult>;
}

let modelPromise: Promise<KokoroInstance | null> | null = null;

function encodeMasteredWav(samples: Float32Array, sampleRate: number): Blob {
  // Trim dead silence cleanly with natural breath cushion + normalize to -1.0 dBFS.
  let start = 0;
  let end = samples.length;
  const threshold = 0.008;
  while (start < end && Math.abs(samples[start]) <= threshold) start++;
  while (end > start && Math.abs(samples[end - 1]) <= threshold) end--;
  if (start >= end) {
    start = 0;
    end = samples.length;
  } else {
    start = Math.max(0, start - Math.floor(0.03 * sampleRate));
    end = Math.min(samples.length, end + Math.floor(0.08 * sampleRate));
  }

  const len = end - start;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(samples[start + i]);
    if (a > peak) peak = a;
  }
  const gain = peak > 1e-6 ? 0.891 / peak : 1;
  const fadeIn = Math.min(Math.floor(0.008 * sampleRate), len >> 2);
  const fadeOut = Math.min(Math.floor(0.025 * sampleRate), len >> 2);

  const buffer = new ArrayBuffer(44 + len * 2);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, len * 2, true);

  let offset = 44;
  for (let i = 0; i < len; i++) {
    let env = 1;
    if (i < fadeIn) env = i / fadeIn;
    else if (i >= len - fadeOut) env = (len - 1 - i) / fadeOut;
    const s = Math.max(-1, Math.min(1, samples[start + i] * gain * env));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function loadKokoro(): Promise<KokoroInstance | null> {
  if (modelPromise) return modelPromise;
  modelPromise = import('kokoro-js')
    .then(async ({ KokoroTTS }) => {
      const tts = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
      });
      return tts as unknown as KokoroInstance;
    })
    .catch(() => {
      modelPromise = null;
      return null;
    });
  return modelPromise;
}

/**
 * Starts downloading & caching Kokoro-82M (q8 WASM, ~86 MB cached once) silently
 * in the background after the user opens Jiya.
 */
export function preloadKokoro(): void {
  void loadKokoro();
}

/**
 * Synthesizes dynamic outside-portfolio replies directly in the browser using
 * the EXACT same `af_heart` Kokoro-82M voice as all 40 pre-rendered /voice/*.ogg clips.
 * Zero API keys, zero daily limits, zero system voice, works identically on Vercel & localhost.
 */
export async function synthesizeKokoro(text: string): Promise<Blob | null> {
  const clean = text
    .replace(/Three\.js/gi, 'Three J S')
    .replace(/Node\.js/gi, 'Node J S')
    .replace(/React\.js/gi, 'React J S')
    .replace(/Express\.js/gi, 'Express J S')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return null;

  const tts = await loadKokoro();
  if (!tts) return null;

  try {
    const out = await tts.generate(clean, { voice: KOKORO_VOICE, speed: KOKORO_SPEED });
    return encodeMasteredWav(out.audio, out.sampling_rate);
  } catch {
    return null;
  }
}
