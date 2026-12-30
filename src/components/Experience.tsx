import { memo, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { EXPERIENCE } from '../data/portfolio';
import {
  MaskReveal,
  ParallaxLayer,
  RuleDraw,
  ScrollPlane3D,
  SectionHeader,
  TextReveal,
} from './MotionPrimitives';

export const Experience = memo(function Experience() {
  const listRef = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();

  const { scrollYProgress: lineScale } = useScroll({
    target: listRef,
    offset: ['start 86%', 'end 78%'],
  });
  const dotTop = useTransform(lineScale, [0, 1], ['0%', '100%']);

  return (
    <section className="relative w-full py-24 md:py-32 overflow-x-clip">
      <ParallaxLayer
        y={[64, -72]}
        x={['-4%', '4%']}
        className="pointer-events-none hidden md:block absolute right-8 top-24 z-0"
      >
        <span
          aria-hidden="true"
          className="font-display font-bold uppercase text-[clamp(7rem,15vw,14rem)] leading-none tracking-[-0.06em] text-white/[0.025] select-none block"
        >
          Exp
        </span>
      </ParallaxLayer>

      <div className="relative z-10 max-w-[1280px] mx-auto px-6 md:px-12">
        <SectionHeader title="Experience" index="03" tone="dark" parallax />

        <div ref={listRef} className="relative">
          {/* Clean minimal vertical timeline spine driven directly by scroll */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute left-[calc(33.333%-0.5px)] top-0 bottom-0 w-px bg-white/12"
          >
            <motion.div
              style={{ scaleY: shouldReduce ? 1 : lineScale }}
              className="w-full h-full origin-top bg-[var(--color-signal)] will-change-transform"
            />
            {!shouldReduce && (
              <motion.span
                style={{ top: dotTop }}
                className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[var(--color-signal)]"
              />
            )}
          </div>

          {EXPERIENCE.map((item) => (
            <ScrollPlane3D key={item.id} enterAngle={10} exitAngle={-4}>
              <article className="relative py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
                <span
                  aria-hidden="true"
                  className="hidden lg:block absolute left-[calc(33.333%-4.5px)] top-[3.75rem] w-[9px] h-[9px] rounded-full bg-[#0f0f0f] border-2 border-[var(--color-signal)] z-10"
                />

                <ParallaxLayer y={[16, -16]} className="lg:col-span-4 lg:pr-8 space-y-1.5">
                  <TextReveal delay={0.04} y={10}>
                    <p className="font-mono text-[0.8125rem] text-[var(--color-dark-muted)] tabular-nums">
                      {item.period}
                    </p>
                  </TextReveal>
                  <MaskReveal delay={0.08}>
                    <p className="text-[1.0625rem] font-semibold text-[#f4f4f2]">
                      {item.company}
                    </p>
                  </MaskReveal>
                  <TextReveal delay={0.12} y={8}>
                    <p className="text-[0.875rem] text-[var(--color-dark-muted)]">{item.location}</p>
                  </TextReveal>
                </ParallaxLayer>

                <ParallaxLayer y={[30, -24]} className="lg:col-span-8 lg:pl-12">
                  <MaskReveal delay={0.06}>
                    <h3 className="font-display text-[1.5rem] md:text-[1.9375rem] font-bold tracking-[-0.028em] leading-[1.14] text-[#ffffff]">
                      {item.role}
                    </h3>
                  </MaskReveal>
                  <ul className="mt-5 space-y-3 max-w-[60ch]">
                    {item.bullets.map((bullet, bIdx) => (
                      <TextReveal key={bullet} delay={0.1 + bIdx * 0.04} y={10}>
                        <li className="flex items-baseline gap-3.5 text-[1rem] leading-[1.64] text-[var(--color-dark-soft)]">
                          <span aria-hidden="true" className="text-[var(--color-signal)] font-mono">
                            —
                          </span>
                          <span>{bullet}</span>
                        </li>
                      </TextReveal>
                    ))}
                  </ul>
                </ParallaxLayer>

                <RuleDraw delay={0.04} className="absolute bottom-0 left-0 right-0 bg-white/12" />
              </article>
            </ScrollPlane3D>
          ))}
        </div>
      </div>
    </section>
  );
});
