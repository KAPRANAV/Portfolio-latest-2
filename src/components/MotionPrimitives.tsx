import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { cn } from '../lib/utils';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_CURTAIN: [number, number, number, number] = [0.76, 0, 0.24, 1];

export const VIEWPORT_ONCE = { once: true, amount: 'some' } as const;

interface MaskRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  immediate?: boolean;
  ready?: boolean;
}

export function MaskReveal({
  children,
  className,
  delay = 0,
  duration = 0.68,
  immediate = false,
  ready = true,
}: MaskRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();
  // Observe the unclipped outer wrapper so translated inner text never stalls IntersectionObserver
  const isInView = useInView(ref, { once: true, amount: 'some' });

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  const visible = immediate ? ready : isInView;

  return (
    <div ref={ref} className={cn('overflow-hidden', className)}>
      <motion.div
        initial={{ y: '108%', opacity: 0 }}
        animate={visible ? { y: '0%', opacity: 1 } : { y: '108%', opacity: 0 }}
        transition={{ duration, delay, ease: EASE_OUT_EXPO }}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface TextRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  y?: number;
}

/**
 * Lightweight scroll-triggered text/block enter animation.
 * Observes its own unclipped container so nothing ever stalls at opacity 0.
 */
export function TextReveal({
  children,
  className,
  delay = 0,
  duration = 0.58,
  y = 14,
}: TextRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();
  const isInView = useInView(ref, { once: true, amount: 'some' });

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={ref} className={className}>
      <motion.div
        initial={{ y, opacity: 0 }}
        animate={isInView ? { y: 0, opacity: 1 } : { y, opacity: 0 }}
        transition={{ duration, delay, ease: EASE_OUT_EXPO }}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface RuleDrawProps {
  className?: string;
  delay?: number;
  immediate?: boolean;
  ready?: boolean;
}

export function RuleDraw({
  className,
  delay = 0,
  immediate = false,
  ready = true,
}: RuleDrawProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();
  const isInView = useInView(ref, { once: true, amount: 'some' });

  if (shouldReduce) {
    return <div aria-hidden="true" className={cn('h-px w-full', className)} />;
  }

  const visible = immediate ? ready : isInView;
  const bgClasses = className?.match(/\bbg-[^\s]+/g)?.join(' ');
  const layoutClasses = className?.replace(/\bbg-[^\s]+/g, '');

  return (
    <div ref={ref} aria-hidden="true" className={cn('pointer-events-none h-px w-full', layoutClasses)}>
      <motion.div
        initial={{ scaleX: 0 }}
        animate={visible ? { scaleX: 1 } : { scaleX: 0 }}
        transition={{ duration: 0.78, delay, ease: EASE_OUT_EXPO }}
        className={cn('h-full w-full origin-left', bgClasses)}
      />
    </div>
  );
}

interface SectionHeaderProps {
  title: string;
  index: string;
  tone: 'dark' | 'light';
  className?: string;
}

export function SectionHeader({ title, index, tone, className }: SectionHeaderProps) {
  const shouldReduce = useReducedMotion();
  const isDark = tone === 'dark';

  return (
    <div className={cn('relative pb-6', className)}>
      <div className="flex items-baseline justify-between gap-4">
        <MaskReveal>
          <h2
            className={cn(
              'font-display font-bold tracking-[-0.038em] leading-[1.02]',
              'text-[clamp(2rem,1.4rem+2.2vw,3.35rem)]',
              isDark ? 'text-[#f4f4f2]' : 'text-[var(--color-ink)]'
            )}
          >
            {title}
          </h2>
        </MaskReveal>

        <motion.div
          initial={shouldReduce ? false : { opacity: 0, x: 10 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.55, delay: 0.1, ease: EASE_OUT_EXPO }}
          className="flex items-center gap-2.5 shrink-0"
        >
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)]"
          />
          <span
            className={cn(
              'font-mono text-[0.78125rem] tabular-nums',
              isDark ? 'text-[var(--color-dark-muted)]' : 'text-[var(--color-ink-muted)]'
            )}
          >
            {index}
          </span>
        </motion.div>
      </div>

      <RuleDraw
        delay={0.06}
        className={cn(
          'absolute bottom-0 left-0 right-0',
          isDark ? 'bg-white/14' : 'bg-black/14'
        )}
      />
    </div>
  );
}

interface MagneticProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

export function Magnetic({ children, className, strength = 0.24 }: MagneticProps) {
  const ref = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const shouldReduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 20, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 260, damping: 20, mass: 0.5 });

  const handleEnter = () => {
    if (shouldReduce || !ref.current) return;
    rectRef.current = ref.current.getBoundingClientRect();
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduce || e.pointerType !== 'mouse') return;
    const rect = rectRef.current ?? ref.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  };

  const handleLeave = () => {
    rectRef.current = null;
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      style={shouldReduce ? undefined : { x: sx, y: sy }}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={cn('inline-block', className)}
    >
      {children}
    </motion.div>
  );
}

interface ScrollMarqueeProps {
  items: string[];
  className?: string;
}

/**
 * Scroll-linked horizontal kinetic ticker (moves strictly with user scroll).
 */
export function ScrollMarquee({ items, className }: ScrollMarqueeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const x = useTransform(scrollYProgress, [0, 1], ['0%', '-18%']);
  const smoothX = useSpring(x, { stiffness: 120, damping: 24, mass: 0.4 });
  const repeated = [...items, ...items, ...items];

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn('relative w-full overflow-x-clip py-5 select-none', className)}
    >
      <motion.div
        style={shouldReduce ? undefined : { x: smoothX }}
        className="flex items-center gap-8 md:gap-12 whitespace-nowrap will-change-transform"
      >
        {repeated.map((item, idx) => (
          <div key={`${item}-${idx}`} className="flex items-center gap-8 md:gap-12">
            <span className="font-display font-bold uppercase text-[clamp(1.1rem,0.85rem+1.1vw,1.65rem)] tracking-[0.04em] text-black/22">
              {item}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)]/75 shrink-0" />
          </div>
        ))}
      </motion.div>
    </div>
  );
}

const RAIL_SECTIONS = [
  { id: 'top', label: '00' },
  { id: 'about', label: '01' },
  { id: 'work', label: '02' },
  { id: 'experience', label: '03' },
  { id: 'skills', label: '04' },
  { id: 'contact', label: '05' },
];

interface ScrollProgressRailProps {
  onNavigate: (id: string) => void;
}

export const ScrollProgressRail = memo(function ScrollProgressRail({ onNavigate }: ScrollProgressRailProps) {
  const shouldReduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });
  const [activeId, setActiveId] = useState('top');

  useEffect(() => {
    let rafId = 0;
    const sectionEls = RAIL_SECTIONS.map((s) => ({
      id: s.id,
      getEl: () => document.getElementById(s.id),
    }));

    const measure = () => {
      rafId = 0;
      const marker = window.innerHeight * 0.4;
      let current = 'top';
      for (const s of sectionEls) {
        const el = s.getEl();
        if (!el) continue;
        if (el.getBoundingClientRect().top <= marker) {
          current = s.id;
        }
      }
      setActiveId((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <aside
      aria-label="Section progress"
      className="pointer-events-none fixed right-3 md:right-5 top-1/2 -translate-y-1/2 z-[65] hidden xl:flex flex-col items-center gap-3 mix-blend-difference text-white"
    >
      <div className="relative h-40 w-[2px] bg-white/25 overflow-hidden rounded-full">
        <motion.div
          style={{ scaleY: shouldReduce ? scrollYProgress : smoothProgress }}
          className="absolute inset-0 origin-top bg-white will-change-transform"
        />
      </div>

      <div className="flex flex-col items-center gap-2 pointer-events-auto">
        {RAIL_SECTIONS.map((s) => {
          const isActive = activeId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onNavigate(s.id)}
              aria-label={`Jump to section ${s.label}`}
              aria-current={isActive ? 'true' : undefined}
              className="group flex items-center gap-1.5 py-0.5 px-1 cursor-pointer"
            >
              <span
                className={cn(
                  'block h-1.5 w-1.5 rounded-full transition-transform duration-200',
                  isActive
                    ? 'scale-125 bg-white'
                    : 'scale-75 bg-white/35 group-hover:scale-100 group-hover:bg-white/80'
                )}
              />
            </button>
          );
        })}
      </div>
    </aside>
  );
});
