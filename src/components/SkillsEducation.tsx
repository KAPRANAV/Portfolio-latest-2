import { memo, useRef, useState } from 'react';
import { Pause, Play } from '@phosphor-icons/react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { CERTIFICATIONS, EDUCATION, SKILLS } from '../data/portfolio';
import {
  MaskReveal,
  RuleDraw,
  SectionHeader,
  TextReveal,
} from './MotionPrimitives';
import { NumberCounter } from './LiveEffects';

const ALL_SKILLS = SKILLS.flatMap((g) => g.items);

export const SkillsEducation = memo(function SkillsEducation() {
  const sectionRef = useRef<HTMLElement>(null);
  const shouldReduce = useReducedMotion();
  const [tickerPaused, setTickerPaused] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const watermarkX = useTransform(scrollYProgress, [0, 1], ['-6%', '8%']);
  const emblemRotate = useTransform(scrollYProgress, [0, 1], [0, 180]);

  const tickerItems = [...ALL_SKILLS, ...ALL_SKILLS];

  return (
    <section ref={sectionRef} className="relative w-full py-20 md:py-28 overflow-x-clip">
      <motion.span
        aria-hidden="true"
        style={shouldReduce ? undefined : { x: watermarkX }}
        className="pointer-events-none hidden md:block absolute left-8 bottom-12 font-display font-bold text-[clamp(8rem,18vw,16rem)] leading-none tracking-[-0.06em] text-black/[0.03] select-none will-change-transform"
      >
        04
      </motion.span>

      <div className="relative z-10 max-w-[1280px] mx-auto px-6 md:px-12">
        <SectionHeader
          title="Skills & Education"
          index="04"
          tone="light"
          className="mb-8 md:mb-10"
        />

        {/* Live continuous tech marquee with accessible Pause / Play toggle */}
        <div className="relative flex items-center gap-4 mb-12 md:mb-14 pb-5 border-b border-black/10">
          <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
            <div
              className={`skill-marquee-track flex items-center gap-8 whitespace-nowrap w-max ${
                tickerPaused || shouldReduce ? 'is-paused' : ''
              }`}
            >
              {tickerItems.map((tech, idx) => (
                <div key={`${tech}-${idx}`} className="flex items-center gap-8">
                  <span className="font-mono text-[0.78rem] uppercase tracking-[0.12em] text-black/42">
                    {tech}
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-1 h-1 rounded-full bg-[var(--color-signal)]/70"
                  />
                </div>
              ))}
            </div>
          </div>
          {!shouldReduce && (
            <button
              type="button"
              onClick={() => setTickerPaused((p) => !p)}
              aria-label={tickerPaused ? 'Play skills ticker' : 'Pause skills ticker'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-black/14 text-black/60 hover:text-black hover:border-black/40 transition-colors shrink-0 cursor-pointer"
            >
              {tickerPaused ? <Play size={11} weight="fill" /> : <Pause size={11} weight="fill" />}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-0 items-start">
          <div className="lg:col-span-7 lg:pr-14 lg:border-r lg:border-black/12">
            <MaskReveal delay={0.04} className="mb-5">
              <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)]">
                Technical Skills
              </h3>
            </MaskReveal>

            <dl>
              {SKILLS.map((group, gIdx) => (
                <div
                  key={group.area}
                  className="skill-group-row group relative py-5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-6 items-baseline"
                >
                  <dt className="sm:col-span-4">
                    <TextReveal delay={gIdx * 0.04} y={10}>
                      <span className="inline-flex items-center gap-2 font-mono text-[0.8125rem] text-[var(--color-ink-muted)] group-hover:text-[var(--color-ink)] transition-colors">
                        <span
                          aria-hidden="true"
                          className="w-1 h-1 rounded-full bg-black/20 group-hover:bg-[var(--color-signal)] group-hover:scale-150 transition-all duration-200"
                        />
                        {group.area}
                      </span>
                    </TextReveal>
                  </dt>
                  <dd className="sm:col-span-8 flex flex-wrap gap-2">
                    {group.items.map((skill, sIdx) => (
                      <TextReveal key={skill} delay={gIdx * 0.03 + sIdx * 0.025} y={8}>
                        <span
                          data-cursor="TECH"
                          className="inline-block px-2.5 py-1 rounded-sm border border-black/12 bg-black/[0.02] text-[0.875rem] font-medium text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[#f9f9f7] hover:border-[var(--color-ink)] hover:-translate-y-0.5 transition-all duration-200 cursor-default"
                        >
                          {skill}
                        </span>
                      </TextReveal>
                    ))}
                  </dd>
                  <RuleDraw delay={0.04 + gIdx * 0.03} className="absolute bottom-0 left-0 right-0 bg-black/12" />
                  <span
                    aria-hidden="true"
                    className="skill-row-bar pointer-events-none absolute bottom-0 left-0 right-0 h-[1.5px] bg-[var(--color-signal)]"
                  />
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-5 lg:pl-14">
            <div className="flex items-center justify-between mb-5">
              <MaskReveal delay={0.06}>
                <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)]">
                  Education
                </h3>
              </MaskReveal>
              <motion.span
                aria-hidden="true"
                style={shouldReduce ? undefined : { rotate: emblemRotate }}
                className="font-mono text-[0.85rem] text-[var(--color-signal)]/75 select-none"
              >
                ✦
              </motion.span>
            </div>

            <div className="relative pb-8">
              <TextReveal delay={0.1} y={10}>
                <div className="flex flex-wrap items-center gap-2.5 font-mono text-[0.8125rem] text-[var(--color-ink-muted)] tabular-nums">
                  <span>{EDUCATION.period}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[var(--color-signal)]/10 text-[var(--color-signal)] font-medium text-[0.75rem]">
                    CGPA <NumberCounter to={7.62} decimals={2} duration={1.35} /> / 10
                  </span>
                </div>
              </TextReveal>
              <MaskReveal delay={0.14} className="mt-2.5">
                <p className="font-display text-[1.4375rem] font-bold tracking-[-0.022em] text-[var(--color-ink)] leading-snug">
                  {EDUCATION.degree}
                </p>
              </MaskReveal>
              <TextReveal delay={0.18} y={10}>
                <p className="mt-1.5 text-[0.9375rem] text-[var(--color-ink-soft)]">
                  {EDUCATION.school}, {EDUCATION.location}
                </p>
              </TextReveal>
              <RuleDraw delay={0.16} className="absolute bottom-0 left-0 right-0 bg-black/12" />
            </div>

            <div className="pt-8">
              <MaskReveal delay={0.18} className="mb-5">
                <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)]">
                  Certifications
                </h3>
              </MaskReveal>
              <ul className="space-y-4">
                {CERTIFICATIONS.map((cert, idx) => (
                  <li
                    key={cert.title}
                    className="group relative pl-4 border-l-2 border-black/12 hover:border-[var(--color-signal)] hover:translate-x-1 transition-all duration-250"
                  >
                    <MaskReveal delay={0.2 + idx * 0.06}>
                      <p className="text-[1rem] font-semibold text-[var(--color-ink)] leading-snug">
                        {cert.title}
                      </p>
                    </MaskReveal>
                    <TextReveal delay={0.24 + idx * 0.06} y={8}>
                      <p className="text-[0.875rem] text-[var(--color-ink-muted)]">{cert.issuer}</p>
                    </TextReveal>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
