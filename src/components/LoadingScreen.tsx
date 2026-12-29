import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { EASE_CURTAIN, EASE_OUT_EXPO } from './MotionPrimitives';

interface LoadingScreenProps {
  onComplete: () => void;
}

const MIN_DURATION_MS = 1250;
const HOLD_AT_100_MS = 240;
const WORDMARK = 'PORTFOLIO'.split('');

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
      const easedTime = 1 - Math.pow(1 - timeRatio, 2.5);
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
  const ratio = progress / 100;

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label={isReady ? 'Portfolio loaded' : 'Loading portfolio'}
      initial={{ y: 0, opacity: 1 }}
      exit={
        shouldReduce
          ? { opacity: 0, transition: { duration: 0.25, ease: 'easeOut' } }
          : { y: '-100%', transition: { duration: 0.78, ease: EASE_CURTAIN } }
      }
      className="hero-surface fixed inset-0 z-[100] flex flex-col justify-between px-6 md:px-12 py-8 md:py-10 text-[#f4f4f2] overflow-hidden select-none will-change-transform"
    >
      {/* Subtle rotating ambient sweep light */}
      {!shouldReduce && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.1, ease: EASE_OUT_EXPO }}
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[920px] h-[340px] rounded-full bg-gradient-to-r from-white/0 via-white/14 to-white/0 blur-3xl loader-beam"
        />
      )}

      {/* Corner registration crosshairs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 md:inset-6"
      >
        <span className="absolute top-0 left-0 w-3 h-3 border-t border-l border-white/25" />
        <span className="absolute top-0 right-0 w-3 h-3 border-t border-r border-white/25" />
        <span className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-white/25" />
        <span className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-white/25" />
      </div>

      {/* Top minimal hairline rail (no role, no location) */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto">
        <div className="flex items-center justify-between pb-4 font-mono text-[0.72rem] tracking-[0.14em] uppercase text-[#a8a8a2]">
          <motion.span
            initial={shouldReduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
          >
            K A P
          </motion.span>
          <motion.span
            initial={shouldReduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="tabular-nums"
          >
            MMXXVI
          </motion.span>
        </div>
        <motion.div
          aria-hidden="true"
          initial={shouldReduce ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
          className="h-px w-full bg-white/15 origin-left"
        />
      </div>

      {/* Center staggered wordmark + orbital indicator + dual-layer progress rail */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto my-auto">
        <div className="flex items-center gap-3 mb-6 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-[#b4b4ae]">
          <span className="relative inline-flex items-center justify-center w-4 h-4 shrink-0" aria-hidden="true">
            <span
              className={`absolute inset-0 rounded-full border border-white/20 ${
                !shouldReduce && !isReady ? 'loader-ring-spin' : ''
              }`}
              style={{ borderTopColor: 'var(--color-signal)' }}
            />
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)]" />
          </span>
          <motion.span
            key={isReady ? 'ready' : 'loading'}
            initial={shouldReduce ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          >
            {isReady ? 'Ready' : 'Loading'}
          </motion.span>
        </div>

        <div className="overflow-hidden" aria-label="Portfolio">
          <div className="flex items-baseline flex-nowrap font-display font-bold uppercase text-[clamp(2.85rem,1.2rem+7.6vw,7.5rem)] leading-[0.9] tracking-[-0.048em] text-[#ffffff]">
            {WORDMARK.map((char, i) => (
              <motion.span
                key={`${char}-${i}`}
                aria-hidden="true"
                initial={shouldReduce ? false : { y: '115%', opacity: 0, rotate: 2 }}
                animate={{ y: '0%', opacity: 1, rotate: 0 }}
                transition={{
                  duration: 0.68,
                  delay: 0.05 + i * 0.038,
                  ease: EASE_OUT_EXPO,
                }}
                className="inline-block will-change-transform"
              >
                {char}
              </motion.span>
            ))}
          </div>
        </div>

        {/* Dual-track progress bar: subtle white lead + signal-red fill */}
        <div
          aria-hidden="true"
          className="relative mt-9 md:mt-11 w-full h-[2px] bg-white/12 overflow-hidden"
        >
          <div
            style={{ transform: `scaleX(${Math.min(1, ratio + 0.045)})` }}
            className="absolute inset-0 origin-left bg-white/30 transition-transform duration-150 will-change-transform"
          />
          <div
            style={{ transform: `scaleX(${ratio})` }}
            className="absolute inset-0 origin-left bg-[var(--color-signal)] will-change-transform"
          />
        </div>

        {/* Dynamic tick markers under progress bar */}
        <div aria-hidden="true" className="mt-2.5 flex items-center justify-between font-mono text-[0.65rem] text-white/30 tabular-nums">
          {[0, 25, 50, 75, 100].map((mark) => (
            <span
              key={mark}
              className={progress >= mark ? 'text-white/75 transition-colors duration-200' : ''}
            >
              {String(mark).padStart(3, '0')}
            </span>
          ))}
        </div>
      </div>

      {/* Bottom index + tabular rolling counter */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto">
        <motion.div
          aria-hidden="true"
          initial={shouldReduce ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.9, delay: 0.1, ease: EASE_OUT_EXPO }}
          className="h-px w-full bg-white/15 origin-right mb-5"
        />
        <div className="flex items-end justify-between gap-6">
          <span className="font-mono text-[0.75rem] text-[#8f8f88] tabular-nums tracking-[0.06em]">
            00 / 05
          </span>
          <div className="flex items-baseline gap-1 font-display font-bold leading-none tracking-[-0.045em] text-[#ffffff] tabular-nums">
            <span className="text-[clamp(2.75rem,1.8rem+3.8vw,4.75rem)]">{padded}</span>
            <span className="font-mono text-[1rem] md:text-[1.125rem] font-normal text-[var(--color-signal)]">
              %
            </span>
          </div>
        </div>
      </div>

      {/* Signal-red trailing shutter line along bottom edge during curtain exit */}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: isReady ? 1 : ratio }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="absolute bottom-0 left-0 right-0 h-[3px] origin-left bg-[var(--color-signal)]"
      />
    </motion.div>
  );
}
