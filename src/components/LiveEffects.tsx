import { memo, useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';

interface NumberCounterProps {
  to: number;
  decimals?: number;
  duration?: number;
  className?: string;
}

export function NumberCounter({
  to,
  decimals = 0,
  duration = 1.15,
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
 * Quiet real-time IST (Asia/Kolkata) local clock for the footer.
 */
export const LiveClockIST = memo(function LiveClockIST() {
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    const format = () => {
      try {
        const formatted = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }).format(new Date());
        setTimeStr(formatted.toUpperCase());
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
    <span className="font-mono text-[0.75rem] text-[#8f8f88] tabular-nums">
      IST · <span className="text-[#c8c8c2]">{timeStr}</span>
    </span>
  );
});
