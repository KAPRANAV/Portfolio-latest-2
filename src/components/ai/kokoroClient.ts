const SYNTH_TIMEOUT_MS = 22000;

type WorkerResponse =
  | { type: 'audio'; id: number; wav: ArrayBuffer }
  | { type: 'error'; id: number; error: string };

interface PendingRequest {
  resolve: (blob: Blob | null) => void;
  timer: number;
  cleanupAbort: () => void;
}

let worker: Worker | null = null;
let workerFailed = false;
let nextId = 1;
const pending = new Map<number, PendingRequest>();

function clearPending(id: number, result: Blob | null): void {
  const entry = pending.get(id);
  if (!entry) return;
  pending.delete(id);
  window.clearTimeout(entry.timer);
  entry.cleanupAbort();
  entry.resolve(result);
}

function resetWorker(): void {
  if (worker) {
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
    worker = null;
  }
  const ids = Array.from(pending.keys());
  for (const id of ids) clearPending(id, null);
}

function ensureWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (worker) return worker;

  try {
    const w = new Worker(new URL('./kokoroWorker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (!msg || typeof msg.id !== 'number') return;
      if (msg.type === 'audio' && msg.wav instanceof ArrayBuffer) {
        clearPending(msg.id, new Blob([msg.wav], { type: 'audio/wav' }));
      } else {
        clearPending(msg.id, null);
      }
    };
    w.onerror = () => {
      workerFailed = true;
      resetWorker();
    };
    worker = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

/**
 * Starts downloading & caching Kokoro-82M (q8 WASM) inside a dedicated Web Worker
 * so the main UI thread, scroll, and 3D hologram never freeze.
 */
export function preloadKokoro(): void {
  const w = ensureWorker();
  w?.postMessage({ type: 'preload' });
}

/**
 * Synthesizes dynamic outside-portfolio replies off the main thread using
 * the exact same `af_heart` Kokoro-82M voice as all pre-rendered /voice/*.ogg clips.
 * Times out and cancels cleanly so the UI can never get stuck.
 */
export function synthesizeKokoro(text: string, signal?: AbortSignal): Promise<Blob | null> {
  if (signal?.aborted) return Promise.resolve(null);
  const clean = text
    .replace(/Three\.js/gi, 'Three J S')
    .replace(/Node\.js/gi, 'Node J S')
    .replace(/React\.js/gi, 'React J S')
    .replace(/Express\.js/gi, 'Express J S')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return Promise.resolve(null);

  const w = ensureWorker();
  if (!w) return Promise.resolve(null);

  const id = nextId++;
  return new Promise<Blob | null>((resolve) => {
    const onAbort = () => {
      clearPending(id, null);
    };
    const cleanupAbort = () => {
      signal?.removeEventListener('abort', onAbort);
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    const timer = window.setTimeout(() => {
      // Terminate a hung worker so subsequent turns recover cleanly.
      clearPending(id, null);
      resetWorker();
    }, SYNTH_TIMEOUT_MS);

    pending.set(id, { resolve, timer, cleanupAbort });
    try {
      w.postMessage({ type: 'synthesize', id, text: clean });
    } catch {
      clearPending(id, null);
    }
  });
}

export function disposeKokoro(): void {
  resetWorker();
}
