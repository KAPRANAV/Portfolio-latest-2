import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { PROFILE } from '../data/portfolio';

interface LoadingScreenProps {
  onComplete: () => void;
}

const MIN_DURATION_MS = 1050;
const HOLD_AT_100_MS = 180;
const EXIT_CURTAIN_EASE: [number, number, number, number] = [0.76, 0, 0.24, 1];

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const shouldReduce = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (shouldReduce) {
      setProgress(100);
      setIsReady(true);
      const id = window.setTimeout(onComplete, 160);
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

    // Safety cap so a slow external font request never traps the visitor
    const fallbackTimer = window.setTimeout(() => {
      assetsLoaded = true;
      fontsLoaded = true;
    }, 2600);

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const timeRatio = Math.min(1, elapsed / MIN_DURATION_MS);
      const easedTime = 1 - Math.pow(1 - timeRatio, 2.4);
      const readyToFinish = assetsLoaded && fontsLoaded;
      const target = readyToFinish ? easedTime * 100 : Math.min(92, easedTime * 92);
      const rounded = Math.round(target);

      setProgress((prev) => (rounded > prev ? rounded : prev));

      if (readyToFinish && timeRatio >= 1) {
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

  const padded = String(progress).padStart(3, '0');

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label={isReady ? 'Portfolio loaded' : 'Loading portfolio'}
      initial={{ y: 0, opacity: 1 }}
      exit={
        shouldReduce
          ? { opacity: 0, transition: { duration: 0.25, ease: 'easeOut' } }
          : { y: '-100%', transition: { duration: 0.72, ease: EXIT_CURTAIN_EASE } }
      }
      className="hero-surface fixed inset-0 z-[100] flex flex-col justify-between px-6 md:px-12 py-8 md:py-10 text-[#f4f4f2] overflow-hidden select-none will-change-transform"
    >
      {/* Top meta rail */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto flex items-baseline justify-between gap-4 pb-4 border-b border-white/15 font-mono text-[0.75rem] md:text-[0.8125rem] text-[#b4b4ae]">
        <span>{PROFILE.role}</span>
        <span>{PROFILE.location}</span>
      </div>

      {/* Center wordmark + hairline progress rail */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto my-auto">
        <div className="flex items-center gap-2.5 mb-5 font-mono text-[0.75rem] uppercase tracking-[0.08em] text-[#b4b4ae]">
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)] shrink-0"
          />
          <span>{isReady ? 'Ready' : 'Loading'}</span>
        </div>

        <div className="overflow-hidden">
          <motion.p
            initial={shouldReduce ? { opacity: 1 } : { y: '105%' }}
            animate={shouldReduce ? { opacity: 1 } : { y: '0%' }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="font-display font-bold uppercase text-[clamp(2.85rem,1.2rem+7.6vw,7.5rem)] leading-[0.9] tracking-[-0.048em] text-[#ffffff]"
          >
            Portfolio
          </motion.p>
        </div>

        <div
          aria-hidden="true"
          className="relative mt-8 md:mt-10 w-full h-[2px] bg-white/12 overflow-hidden"
        >
          <div
            style={{ transform: `scaleX(${progress / 100})` }}
            className="absolute inset-0 origin-left bg-[var(--color-signal)] will-change-transform"
          />
        </div>
      </div>

      {/* Bottom index + tabular percentage */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto pt-5 border-t border-white/15 flex items-end justify-between gap-6">
        <span className="font-mono text-[0.75rem] text-[#8f8f88] tabular-nums">
          00 / 05
        </span>
        <div className="flex items-baseline gap-1 font-display font-bold leading-none tracking-[-0.045em] text-[#ffffff] tabular-nums">
          <span className="text-[clamp(2.75rem,1.8rem+3.8vw,4.75rem)]">{padded}</span>
          <span className="font-mono text-[1rem] md:text-[1.125rem] font-normal text-[var(--color-signal)]">
            %
          </span>
        </div>
      </div>
    </motion.div>
  );
}
