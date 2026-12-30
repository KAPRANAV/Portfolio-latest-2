import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { EASE_CURTAIN, EASE_OUT_EXPO } from './MotionPrimitives';

interface LoadingScreenProps {
  onComplete: () => void;
}

const MIN_DURATION_MS = 1050;
const HOLD_AT_100_MS = 180;

/**
 * Minimal editorial preloader: refined small LOADING wordmark with a crisp
 * left-to-right ink fill and a subtle skeleton-style glazing shimmer sweep,
 * paired with a hairline progress rule and quiet tabular counter.
 */
export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const shouldReduce = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (shouldReduce) {
      setProgress(100);
      setIsReady(true);
      const id = window.setTimeout(onComplete, 120);
      return () => window.clearTimeout(id);
    }

    let cancelled = false;
    let rafId = 0;
    let finishTimer = 0;
    let assetsLoaded = document.readyState === 'complete';
    let fontsLoaded = false;
    const startTime = performance.now();

    const markFonts = () => {
      fontsLoaded = true;
    };
    const onWindowLoad = () => {
      assetsLoaded = true;
    };

    if (document.fonts?.ready) {
      document.fonts.ready.then(markFonts, markFonts);
    } else {
      fontsLoaded = true;
    }

    if (!assetsLoaded) {
      window.addEventListener('load', onWindowLoad, { once: true });
    }

    const fallbackTimer = window.setTimeout(() => {
      assetsLoaded = true;
      fontsLoaded = true;
    }, 2400);

    const tick = (now: number) => {
      if (cancelled) return;
      const timeRatio = Math.min(1, (now - startTime) / MIN_DURATION_MS);
      const eased = 1 - Math.pow(1 - timeRatio, 2.3);
      const ready = assetsLoaded && fontsLoaded;
      const next = Math.round(ready ? eased * 100 : Math.min(92, eased * 92));

      setProgress((prev) => (next > prev ? next : prev));

      if (ready && timeRatio >= 1) {
        setProgress(100);
        setIsReady(true);
        finishTimer = window.setTimeout(() => {
          if (!cancelled) onComplete();
        }, HOLD_AT_100_MS);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(finishTimer);
      window.removeEventListener('load', onWindowLoad);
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

      {/* Refined smaller LOADING wordmark with skeleton glazing shimmer */}
      <div className="max-w-[1280px] w-full mx-auto flex flex-col items-center">
        <motion.div
          initial={shouldReduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduce ? undefined : { opacity: 0, y: -14, transition: { duration: 0.28, ease: EASE_OUT_EXPO } }}
          transition={{ duration: 0.52, ease: EASE_OUT_EXPO }}
          className="relative inline-block overflow-hidden"
        >
          {/* Base muted ghost text */}
          <span
            aria-hidden="true"
            className="block font-display font-semibold uppercase text-[clamp(1.25rem,2.4vw,2.1rem)] leading-none tracking-[0.26em] pl-[0.26em] text-white/18 whitespace-nowrap"
          >
            Loading
          </span>

          {/* Crisp ink fill sweeping smoothly left-to-right with progress */}
          <span
            style={{ clipPath: `inset(0 ${clipRight}% 0 0)` }}
            className="block absolute inset-0 font-display font-semibold uppercase text-[clamp(1.25rem,2.4vw,2.1rem)] leading-none tracking-[0.26em] pl-[0.26em] text-white/90 whitespace-nowrap will-change-[clip-path]"
          >
            Loading
          </span>

          {/* Shiny glazing / skeleton shimmer clipped strictly to the letterforms */}
          {!shouldReduce && (
            <span
              aria-hidden="true"
              className="loader-glaze-text pointer-events-none block absolute inset-0 font-display font-semibold uppercase text-[clamp(1.25rem,2.4vw,2.1rem)] leading-none tracking-[0.26em] pl-[0.26em] whitespace-nowrap"
            >
              Loading
            </span>
          )}
        </motion.div>
      </div>

      {/* Bottom hairline rule with subtle glaze glint + quiet percentage */}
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
            className="absolute inset-0 origin-left bg-white/80 will-change-transform"
          />
          {!shouldReduce && (
            <span className="loader-bar-glaze pointer-events-none absolute inset-y-0 left-0 w-1/3" />
          )}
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
