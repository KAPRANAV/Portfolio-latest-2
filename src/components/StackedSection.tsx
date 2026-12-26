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
  const dimOpacity = useMotionValue(0);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const updateTop = () => {
      const vh = window.innerHeight;
      const height = el.getBoundingClientRect().height;
      setStickyTop(height > vh ? Math.floor(vh - height) : 0);
    };

    updateTop();
    const ro = new ResizeObserver(updateTop);
    ro.observe(el);
    window.addEventListener('resize', updateTop, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateTop);
    };
  }, []);

  useEffect(() => {
    if (isLast || shouldReduce) {
      scale.set(1);
      dimOpacity.set(0);
      return;
    }

    let vh = window.innerHeight || 1;
    const sync = () => {
      const sentinel = coverSentinelRef.current;
      if (!sentinel) return;
      const top = sentinel.getBoundingClientRect().top;
      const raw = (vh - top) / vh;
      const progress = raw <= 0.008 ? 0 : Math.min(1, raw);
      const eased = 1 - Math.pow(1 - progress, 1.5);
      scale.set(1 - eased * 0.038);
      dimOpacity.set(eased * 0.22);
    };

    const onResize = () => {
      vh = window.innerHeight || 1;
      sync();
    };

    sync();
    stackListeners.add(sync);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      stackListeners.delete(sync);
      window.removeEventListener('resize', onResize);
    };
  }, [isLast, shouldReduce, scale, dimOpacity]);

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
          'sticky w-full min-h-[100svh] flex flex-col justify-center',
          !isFirst && 'rounded-t-[20px] md:rounded-t-[28px]',
          !isFirst &&
            (tone === 'dark'
              ? 'shadow-[0_-24px_64px_-16px_rgba(0,0,0,0.48)] border-t border-white/12'
              : 'shadow-[0_-20px_54px_-18px_rgba(15,15,15,0.18)] border-t border-black/10'),
          TONE_CLASS[tone],
          className
        )}
      >
        <motion.div
          style={{ scale }}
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
