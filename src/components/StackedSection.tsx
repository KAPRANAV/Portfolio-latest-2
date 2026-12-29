import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { cn } from '../lib/utils';

export type SheetTone = 'gallery' | 'white' | 'stone' | 'dark';

const TONE_CLASS: Record<SheetTone, string> = {
  gallery: 'surface-light text-[var(--color-ink)]',
  white: 'surface-light text-[var(--color-ink)]',
  stone: 'surface-stone text-[var(--color-ink)]',
  dark: 'surface-dark text-[#f4f4f2]',
};

// Shared synchronous scroll listeners invoked on the exact same rAF tick as Lenis
// so sticky sheets and their scale/dim depth transforms never drift by a frame.
const stackListeners = new Set<() => void>();

export function notifyStackScroll() {
  stackListeners.forEach((fn) => fn());
}

interface StackedSectionProps {
  id: string;
  zIndex: number;
  tone: SheetTone;
  children: ReactNode;
  isFirst?: boolean;
  isLast?: boolean;
  className?: string;
}

/**
 * Sticky z-index stacking sheet synced to the active scroll frame.
 * Tall sheets pin at their bottom edge (`vh - height`) so no content is clipped.
 */
export function StackedSection({
  id,
  zIndex,
  tone,
  children,
  isFirst = false,
  isLast = false,
  className,
}: StackedSectionProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const coverSentinelRef = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();
  const [stickyTop, setStickyTop] = useState(0);

  const scale = useMotionValue(1);
  const yOffset = useMotionValue(0);
  const dimOpacity = useMotionValue(0);
  const edgeSweep = useMotionValue(0);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    let rafId = 0;
    let lastWidth = window.innerWidth;
    let lastVh = window.innerHeight;
    const updateTop = (force = false) => {
      rafId = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Ignore small URL-bar collapse height jitter on touch devices to prevent sticky snap
      if (!force && isCoarse && vw === lastWidth && Math.abs(vh - lastVh) < 120) {
        return;
      }
      lastWidth = vw;
      lastVh = vh;
      const height = el.getBoundingClientRect().height;
      const next = height > vh ? Math.floor(vh - height) : 0;
      setStickyTop((prev) => (prev === next ? prev : next));
    };

    const scheduleUpdate = () => {
      if (!rafId) rafId = requestAnimationFrame(() => updateTop(false));
    };

    const onOrientation = () => updateTop(true);
    updateTop(true);
    const ro = new ResizeObserver(scheduleUpdate);
    ro.observe(el);
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('orientationchange', onOrientation, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', onOrientation);
    };
  }, []);

  useEffect(() => {
    if (shouldReduce) {
      scale.set(1);
      yOffset.set(0);
      dimOpacity.set(0);
      edgeSweep.set(1);
      return;
    }

    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    let vh = window.innerHeight || 1;
    let lastW = window.innerWidth;
    let prevScale = 1;
    let prevY = 0;
    let prevDim = 0;
    let prevSweep = 0;

    const sync = () => {
      // Depth recede for the sheet being covered (dirty-checked to avoid redundant writes)
      if (!isLast) {
        const sentinel = coverSentinelRef.current;
        if (sentinel) {
          const top = sentinel.getBoundingClientRect().top;
          const raw = (vh - top) / vh;
          const progress = raw <= 0.008 ? 0 : Math.min(1, raw);
          const eased = 1 - Math.pow(1 - progress, 1.6);
          const nextScale = 1 - eased * 0.048;
          const nextY = -eased * 26;
          const nextDim = eased * 0.28;
          if (Math.abs(nextScale - prevScale) > 0.0005) {
            prevScale = nextScale;
            scale.set(nextScale);
          }
          if (Math.abs(nextY - prevY) > 0.1) {
            prevY = nextY;
            yOffset.set(nextY);
          }
          if (Math.abs(nextDim - prevDim) > 0.002) {
            prevDim = nextDim;
            dimOpacity.set(nextDim);
          }
        }
      }

      // Entering signal-red hairline sweep along the top rounded rim
      if (!isFirst) {
        const sheet = sheetRef.current;
        if (sheet) {
          const top = sheet.getBoundingClientRect().top;
          const nextSweep = Math.max(0, Math.min(1, (vh - top) / (vh * 0.72)));
          if (Math.abs(nextSweep - prevSweep) > 0.002) {
            prevSweep = nextSweep;
            edgeSweep.set(nextSweep);
          }
        }
      }
    };

    const onResize = () => {
      const vw = window.innerWidth;
      const nextVh = window.innerHeight || 1;
      if (isCoarse && vw === lastW && Math.abs(nextVh - vh) < 120) return;
      lastW = vw;
      vh = nextVh;
      sync();
    };

    sync();
    stackListeners.add(sync);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      stackListeners.delete(sync);
      window.removeEventListener('resize', onResize);
    };
  }, [isFirst, isLast, shouldReduce, scale, yOffset, dimOpacity, edgeSweep]);

  return (
    <>
      <div
        id={id}
        data-section-anchor={id}
        aria-hidden="true"
        className="w-full h-0 pointer-events-none scroll-mt-0"
      />
      <div
        ref={sheetRef}
        style={{ zIndex, top: `${stickyTop}px` }}
        className={cn(
          'sticky w-full min-h-[100svh] flex flex-col justify-center overflow-x-clip',
          !isFirst && 'rounded-t-[20px] md:rounded-t-[28px]',
          !isFirst &&
            (tone === 'dark'
              ? 'shadow-[0_-24px_64px_-16px_rgba(0,0,0,0.56)] border-t border-white/12'
              : 'shadow-[0_-22px_58px_-18px_rgba(15,15,15,0.22)] border-t border-black/10'),
          TONE_CLASS[tone],
          className
        )}
      >
        {!isFirst && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX: edgeSweep }}
            className="pointer-events-none absolute top-0 left-5 right-5 md:left-8 md:right-8 h-[2px] origin-left bg-gradient-to-r from-[var(--color-signal)]/80 via-[var(--color-signal)]/35 to-transparent will-change-transform z-20"
          />
        )}

        <motion.div
          style={{ scale, y: yOffset }}
          className="stack-sheet w-full flex-1 flex flex-col justify-center will-change-transform"
        >
          {children}
        </motion.div>

        {!isLast && (
          <motion.div
            aria-hidden="true"
            style={{ opacity: dimOpacity }}
            className={cn(
              'pointer-events-none absolute inset-0 bg-black will-change-[opacity]',
              !isFirst && 'rounded-t-[20px] md:rounded-t-[28px]'
            )}
          />
        )}
      </div>

      {!isLast && (
        <div
          ref={coverSentinelRef}
          aria-hidden="true"
          className="w-full h-0 pointer-events-none"
        />
      )}
    </>
  );
}
