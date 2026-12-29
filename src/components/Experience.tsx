import { memo, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { EXPERIENCE } from '../data/portfolio';
import {
  EASE_OUT_EXPO,
  MaskReveal,
  RuleDraw,
  SectionHeader,
  TextReveal,
  VIEWPORT_ONCE,
} from './MotionPrimitives';

export const Experience = memo(function Experience() {
  const listRef = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ['start 88%', 'end 80%'],
  });
  const lineScale = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 26,
    restDelta: 0.001,
  });
  const beaconTop = useTransform(lineScale, [0, 1], ['0%', '100%']);

  return (
    <section className="relative w-full py-20 md:py-28 overflow-x-clip">
      <div className="max-w-[1280px] mx-auto px-6 md:px-12">
        <SectionHeader title="Experience" index="03" tone="light" />

        <div ref={listRef} className="relative">
          {/* Continuous scroll-linked vertical timeline spine + live glowing beacon (desktop) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute left-[calc(33.333%-0.5px)] top-0 bottom-0 w-px bg-black/10"
          >
            <motion.div
              style={{ scaleY: shouldReduce ? 1 : lineScale }}
              className="w-full h-full origin-top bg-[var(--color-signal)] will-change-transform"
            />
            {!shouldReduce && (
              <motion.span
                style={{ top: beaconTop }}
                className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[var(--color-signal)] shadow-[0_0_16px_4px_rgba(209,56,34,0.45)] will-change-[top]"
              />
            )}
          </div>

          {EXPERIENCE.map((item) => (
            <motion.article
              key={item.id}
              data-cursor="ROLE"
              initial={shouldReduce ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
              className="exp-row group relative py-12 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start"
            >
              {/* Soft hover highlight sheen across row */}
              <div aria-hidden="true" className="exp-sheen pointer-events-none absolute inset-0" />

              {/* Animated milestone dot with expanding sonar ping ring */}
              <motion.span
                aria-hidden="true"
                initial={shouldReduce ? false : { scale: 0.35, opacity: 0 }}
                whileInView={{ scale: 1, opacity: 1 }}
                viewport={VIEWPORT_ONCE}
                transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.08 }}
                className="hidden lg:flex items-center justify-center absolute left-[calc(33.333%-5px)] top-[3.65rem] w-[10px] h-[10px] rounded-full bg-[var(--color-stone)] border-2 border-[var(--color-signal)] z-10 transition-transform duration-300 group-hover:scale-125"
              >
                <span className="sonar-ping absolute inset-[-3px] rounded-full border border-[var(--color-signal)]/70" />
              </motion.span>

              <div className="lg:col-span-4 lg:pr-8 space-y-1.5">
                <TextReveal delay={0.04} y={10}>
                  <p className="font-mono text-[0.8125rem] text-[var(--color-ink-muted)] tabular-nums">
                    {item.period}
                  </p>
                </TextReveal>
                <MaskReveal delay={0.08}>
                  <p className="text-[1.0625rem] font-semibold text-[var(--color-ink)]">
                    {item.company}
                  </p>
                </MaskReveal>
                <TextReveal delay={0.12} y={8}>
                  <p className="text-[0.875rem] text-[var(--color-ink-muted)]">{item.location}</p>
                </TextReveal>
              </div>

              <div className="lg:col-span-8 lg:pl-12">
                <MaskReveal delay={0.06}>
                  <h3 className="font-display text-[1.5rem] md:text-[1.9375rem] font-bold tracking-[-0.028em] leading-[1.14] text-[var(--color-ink)]">
                    {item.role}
                  </h3>
                </MaskReveal>
                <ul className="mt-5 space-y-3 max-w-[60ch]">
                  {item.bullets.map((bullet, bIdx) => (
                    <motion.li
                      key={bullet}
                      initial={shouldReduce ? false : { opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={VIEWPORT_ONCE}
                      transition={{
                        duration: 0.48,
                        delay: 0.1 + bIdx * 0.045,
                        ease: EASE_OUT_EXPO,
                      }}
                      className="flex items-baseline gap-3.5 text-[1rem] leading-[1.64] text-[var(--color-ink-soft)]"
                    >
                      <span
                        aria-hidden="true"
                        className="text-[var(--color-signal)] font-mono font-medium"
                      >
                        —
                      </span>
                      <span>{bullet}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>

              <RuleDraw delay={0.04} className="absolute bottom-0 left-0 right-0 bg-black/12" />
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
});
