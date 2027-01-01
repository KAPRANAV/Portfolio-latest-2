import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import cutoutImg from '../media/pranav-cutout.webp';
import { preloadCharacterModel } from './ai/modelCache';
import { EASE_CURTAIN, EASE_OUT_EXPO } from './MotionPrimitives';

interface LoadingScreenProps {
  onComplete: () => void;
}

const HOLD_AT_100_MS = 220;
const STALLED_RESOURCE_TIMEOUT_MS = 30000;

function waitForImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(resolve, STALLED_RESOURCE_TIMEOUT_MS);
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = src;
  });
}

function waitForDocumentImages(): Promise<void> {
  const imgs = Array.from(document.querySelectorAll('img'));
  const srcs = new Set<string>([cutoutImg]);
  for (const img of imgs) {
    if (img.currentSrc || img.src) srcs.add(img.currentSrc || img.src);
  }
  return Promise.all(Array.from(srcs, waitForImage)).then(() => undefined);
}

function waitForWindowLoad(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, STALLED_RESOURCE_TIMEOUT_MS);
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    window.addEventListener('load', done, { once: true });
  });
}

function waitForFonts(): Promise<void> {
  if (!document.fonts?.ready) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, STALLED_RESOURCE_TIMEOUT_MS);
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    document.fonts.ready.then(done, done);
  });
}

/**
 * Minimal editorial preloader that stays visible until every critical resource
 * (window load, web fonts, decoded images, lazy AI chunk, and /character.glb)
 * has actually finished loading.
 */
export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const shouldReduce = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let finishTimer = 0;

    const weights = {
      windowLoad: 0.2,
      fonts: 0.12,
      images: 0.15,
      aiChunk: 0.1,
      model: 0.43,
    };

    const status = {
      windowLoad: 0,
      fonts: 0,
      images: 0,
      aiChunk: 0,
      model: 0,
    };

    let allSettled = false;
    let displayed = 0;

    const computeTarget = () =>
      (status.windowLoad * weights.windowLoad +
        status.fonts * weights.fonts +
        status.images * weights.images +
        status.aiChunk * weights.aiChunk +
        status.model * weights.model) *
      100;

    const tasks: Promise<void>[] = [
      waitForWindowLoad().then(() => {
        status.windowLoad = 1;
      }),
      waitForFonts().then(() => {
        status.fonts = 1;
      }),
      waitForDocumentImages().then(() => {
        status.images = 1;
      }),
      import('./ai/PortfolioAI').then(
        () => {
          status.aiChunk = 1;
        },
        () => {
          status.aiChunk = 1;
        },
      ),
      new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          status.model = 1;
          resolve();
        }, STALLED_RESOURCE_TIMEOUT_MS);
        preloadCharacterModel((ratio) => {
          status.model = Math.max(status.model, ratio);
        }).then(
          () => {
            window.clearTimeout(timer);
            status.model = 1;
            resolve();
          },
          () => {
            window.clearTimeout(timer);
            status.model = 1;
            resolve();
          },
        );
      }),
    ];

    void Promise.all(tasks).then(() => {
      allSettled = true;
    });

    const tick = () => {
      if (cancelled) return;
      const target = allSettled ? 100 : Math.min(99, computeTarget());
      displayed += (target - displayed) * (shouldReduce ? 1 : 0.16);
      if (Math.abs(target - displayed) < 0.35) displayed = target;

      const rounded = Math.round(displayed);
      setProgress((prev) => (rounded > prev ? rounded : prev));

      if (allSettled && rounded >= 100) {
        setProgress(100);
        setIsReady(true);
        finishTimer = window.setTimeout(() => {
          if (!cancelled) onComplete();
        }, shouldReduce ? 80 : HOLD_AT_100_MS);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(finishTimer);
    };
  }, [onComplete, shouldReduce]);

  const clipRight = 100 - progress;

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label={isReady ? 'Portfolio loaded' : 'Loading portfolio'}
      initial={{ y: 0, opacity: 1 }}
      exit={
        shouldReduce
          ? { opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }
          : { y: '-100%', transition: { duration: 0.72, ease: EASE_CURTAIN } }
      }
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#0f0f0f] px-6 md:px-12 py-8 md:py-10 text-[#f4f4f2] select-none will-change-transform"
    >
      <div aria-hidden="true" className="h-4" />

      <div className="max-w-[1280px] w-full mx-auto flex flex-col items-center">
        <motion.div
          initial={shouldReduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduce ? undefined : { opacity: 0, y: -14, transition: { duration: 0.28, ease: EASE_OUT_EXPO } }}
          transition={{ duration: 0.52, ease: EASE_OUT_EXPO }}
          className="relative inline-block overflow-hidden"
        >
          <span
            aria-hidden="true"
            className="block font-display font-semibold uppercase text-[clamp(1.25rem,2.4vw,2.1rem)] leading-none tracking-[0.26em] pl-[0.26em] text-white/18 whitespace-nowrap"
          >
            Loading
          </span>

          <span
            style={{ clipPath: `inset(0 ${clipRight}% 0 0)` }}
            className="block absolute inset-0 font-display font-semibold uppercase text-[clamp(1.25rem,2.4vw,2.1rem)] leading-none tracking-[0.26em] pl-[0.26em] text-white/92 whitespace-nowrap will-change-[clip-path]"
          >
            Loading
          </span>
        </motion.div>
      </div>

      <motion.div
        exit={shouldReduce ? undefined : { opacity: 0, transition: { duration: 0.24 } }}
        className="max-w-[1280px] w-full mx-auto"
      >
        <div
          aria-hidden="true"
          className="relative w-full h-px bg-white/12 overflow-hidden"
        >
          <div
            style={{ transform: `scaleX(${progress / 100})` }}
            className="absolute inset-0 origin-left bg-white/85 will-change-transform"
          />
        </div>
        <div className="mt-3 flex items-center justify-end font-mono text-[0.75rem] text-[#8f8f88] tabular-nums">
          <span className={progress === 100 ? 'text-white transition-colors duration-200' : ''}>
            {String(progress).padStart(2, '0')}
          </span>
          <span className="ml-0.5 text-[var(--color-signal)]">%</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
