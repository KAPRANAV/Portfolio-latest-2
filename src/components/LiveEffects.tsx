import { memo, useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

/**
 * Lightweight, offscreen-pausing monochrome + signal-red interactive constellation
 * field for dark sections (Projects & Contact). Never runs when offscreen or under
 * prefers-reduced-motion.
 */
interface AmbientLiveFieldProps {
  particleCount?: number;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  accent: boolean;
  phase: number;
}

export const AmbientLiveField = memo(function AmbientLiveField({
  particleCount = 34,
  className = '',
}: AmbientLiveFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shouldReduce = useReducedMotion();

  useEffect(() => {
    if (shouldReduce) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let isVisible = false;
    let isTabVisible = !document.hidden;
    let particles: Particle[] = [];
    const pointer = { x: -9999, y: -9999, active: false };
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const effectiveCount = isCoarse
      ? Math.max(12, Math.round(particleCount * 0.45))
      : particleCount;
    const maxDpr = isCoarse ? 1 : 1.5;

    const initParticles = () => {
      particles = Array.from({ length: effectiveCount }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.24,
        r: i % 9 === 0 ? 2.1 : 1.15 + Math.random() * 0.85,
        accent: i % 9 === 0,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) initParticles();
    };

    const draw = (time: number) => {
      if (!isVisible || !isTabVisible) {
        rafId = 0;
        return;
      }
      ctx.clearRect(0, 0, width, height);

      const t = time * 0.001;
      const linkDist = 115;
      const pointerDist = 165;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -10) p.x = width + 10;
        else if (p.x > width + 10) p.x = -10;
        if (p.y < -10) p.y = height + 10;
        else if (p.y > height + 10) p.y = -10;

        // Soft pointer attraction/repel ripple
        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8 && dist < pointerDist) {
            const pull = (1 - dist / pointerDist) * 0.015;
            p.x -= dx * pull;
            p.y -= dy * pull;

            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = p.accent
              ? `rgba(209, 56, 34, ${(1 - dist / pointerDist) * 0.34})`
              : `rgba(255, 255, 255, ${(1 - dist / pointerDist) * 0.14})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }

        // Subtle connecting hairlines between nearby nodes
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < linkDist * linkDist) {
            const alpha = (1 - Math.sqrt(dSq) / linkDist) * 0.11;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle =
              p.accent || q.accent
                ? `rgba(209, 56, 34, ${alpha * 1.45})`
                : `rgba(255, 255, 255, ${alpha})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }

        // Draw node with gentle breathing opacity
        const pulse = 0.65 + 0.35 * Math.sin(t * 1.7 + p.phase);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.accent
          ? `rgba(209, 56, 34, ${0.42 + pulse * 0.4})`
          : `rgba(255, 255, 255, ${0.14 + pulse * 0.18})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    const startLoop = () => {
      if (!rafId && isVisible && isTabVisible) rafId = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
    };

    const parent = canvas.parentElement;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) startLoop();
      },
      { threshold: 0.01 }
    );
    io.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);

    parent?.addEventListener('pointermove', onPointerMove, { passive: true });
    parent?.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      parent?.removeEventListener('pointermove', onPointerMove);
      parent?.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [particleCount, shouldReduce]);

  if (shouldReduce) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    />
  );
});

/**
 * Custom architectural cursor ring that stays hidden on the Home/Hero section
 * and activates smoothly once the user scrolls into About -> Contact.
 * Desktop fine pointers only; disabled under reduced motion.
 */
export const LiveCursor = memo(function LiveCursor() {
  const shouldReduce = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);
  const ringX = useSpring(rawX, { stiffness: 320, damping: 28, mass: 0.45 });
  const ringY = useSpring(rawY, { stiffness: 320, damping: 28, mass: 0.45 });

  useEffect(() => {
    if (shouldReduce) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine) return;
    setEnabled(true);

    let scrollRaf = 0;
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        const show = window.scrollY > window.innerHeight * 0.65;
        setActive((prev) => (prev === show ? prev : show));
      });
    };

    let moveRaf = 0;
    let lastTarget: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      lastTarget = e.target as HTMLElement | null;
      if (moveRaf) return;
      moveRaf = requestAnimationFrame(() => {
        moveRaf = 0;
        const target = lastTarget;
        const cursorHost = target?.closest?.('[data-cursor]') as HTMLElement | null;
        const nextLabel = cursorHost?.getAttribute('data-cursor') || null;
        const isInteractive = Boolean(
          cursorHost || target?.closest?.('a, button, input, textarea, [role="button"]')
        );
        setLabel((prev) => (prev === nextLabel ? prev : nextLabel));
        setHovered((prev) => (prev === isInteractive ? prev : isInteractive));
      });
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => {
      rawX.set(-100);
      rawY.set(-100);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave, { passive: true });

    return () => {
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      if (moveRaf) cancelAnimationFrame(moveRaf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [shouldReduce, rawX, rawY]);

  if (!enabled || shouldReduce) return null;

  const size = label ? 58 : hovered ? 42 : 28;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] mix-blend-difference"
      style={{ opacity: active ? 1 : 0, transition: 'opacity 0.35s ease' }}
    >
      {/* Crisp spring-lagged outer ring with optional contextual label */}
      <motion.div
        style={{ x: ringX, y: ringY }}
        className="absolute top-0 left-0 will-change-transform"
      >
        <div
          style={{
            width: `${size}px`,
            height: `${size}px`,
            transform: `translate(-50%, -50%) scale(${pressed ? 0.84 : 1})`,
          }}
          className="rounded-full border border-white/80 flex items-center justify-center transition-[width,height,transform,background-color] duration-200 ease-out"
        >
          {label && (
            <span className="font-mono text-[0.55rem] font-medium tracking-[0.12em] uppercase text-white">
              {label}
            </span>
          )}
        </div>
      </motion.div>

      {/* Instant tracking precision dot */}
      <motion.div
        style={{ x: rawX, y: rawY }}
        className="absolute top-0 left-0 will-change-transform"
      >
        <span
          className="block w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white transition-opacity duration-150"
          style={{ opacity: label ? 0 : 1 }}
        />
      </motion.div>
    </div>
  );
});

/**
 * Animated number counter that smoothly rolls up when scrolled into view.
 */
interface NumberCounterProps {
  to: number;
  decimals?: number;
  duration?: number;
  className?: string;
}

export function NumberCounter({
  to,
  decimals = 0,
  duration = 1.25,
  className = '',
}: NumberCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const shouldReduce = useReducedMotion();
  const isInView = useInView(ref, { once: true, amount: 'some' });
  const [display, setDisplay] = useState(shouldReduce ? to.toFixed(decimals) : (0).toFixed(decimals));

  useEffect(() => {
    if (shouldReduce) {
      setDisplay(to.toFixed(decimals));
      return;
    }
    if (!isInView) return;
    const ctrl = animate(0, to, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest.toFixed(decimals)),
    });
    return () => ctrl.stop();
  }, [isInView, to, decimals, duration, shouldReduce]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {display}
    </span>
  );
}

/**
 * Crisp 8-ray signal-red spark burst for micro-interactions (e.g. Copy Email).
 */
export function SparkBurst({ trigger }: { trigger: number }) {
  const shouldReduce = useReducedMotion();
  if (shouldReduce || trigger === 0) return null;

  const rays = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <span
      key={trigger}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      {rays.map((deg) => (
        <motion.span
          key={deg}
          initial={{ opacity: 1, scaleX: 0.4, x: 0 }}
          animate={{ opacity: 0, scaleX: 1, x: 24 }}
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          style={{ rotate: `${deg}deg`, transformOrigin: 'left center' }}
          className="absolute w-3 h-[1.5px] rounded-full bg-[var(--color-signal)]"
        />
      ))}
    </span>
  );
}

/**
 * Live ticking IST (Asia/Kolkata) local clock for the Contact footer.
 */
export const LiveClockIST = memo(function LiveClockIST() {
  const [timeStr, setTimeStr] = useState('');
  const [colonOn, setColonOn] = useState(true);

  useEffect(() => {
    const format = () => {
      try {
        const now = new Date();
        const parts = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }).format(now);
        setTimeStr(parts.toUpperCase());
        setColonOn(now.getSeconds() % 2 === 0);
      } catch {
        setTimeStr(new Date().toLocaleTimeString());
      }
    };
    format();
    const id = window.setInterval(format, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!timeStr) return null;

  return (
    <div className="inline-flex items-center gap-2 font-mono text-[0.75rem] text-[#9e9e98] tabular-nums">
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full bg-[var(--color-signal)] transition-opacity duration-300 ${
          colonOn ? 'opacity-100' : 'opacity-35'
        }`}
      />
      <span>IST</span>
      <span className="text-[#dcdcd6]">{timeStr}</span>
    </div>
  );
});
