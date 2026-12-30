import { memo } from 'react';
import { CERTIFICATIONS, EDUCATION, SKILLS } from '../data/portfolio';
import {
  MaskReveal,
  ParallaxLayer,
  RuleDraw,
  ScrollPlane3D,
  SectionHeader,
  TextReveal,
} from './MotionPrimitives';
import { NumberCounter } from './LiveEffects';

export const SkillsEducation = memo(function SkillsEducation() {
  return (
    <section className="relative w-full py-24 md:py-32 overflow-x-clip">
      <ParallaxLayer
        y={[68, -64]}
        x={['4%', '-4%']}
        className="pointer-events-none hidden md:block absolute left-8 bottom-16 z-0"
      >
        <span
          aria-hidden="true"
          className="font-display font-bold text-[clamp(8rem,16vw,15rem)] leading-none tracking-[-0.06em] text-white/[0.028] select-none block"
        >
          04
        </span>
      </ParallaxLayer>

      <div className="relative z-10 max-w-[1280px] mx-auto px-6 md:px-12">
        <SectionHeader
          title="Skills & Education"
          index="04"
          tone="dark"
          parallax
          className="mb-12 md:mb-16"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-0 items-start">
          <ParallaxLayer y={[16, -16]} className="lg:col-span-7 lg:pr-14 lg:border-r lg:border-white/12">
            <MaskReveal delay={0.04} className="mb-5">
              <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.06em] text-[var(--color-dark-muted)]">
                Technical Skills
              </h3>
            </MaskReveal>

            <dl>
              {SKILLS.map((group, gIdx) => (
                <ScrollPlane3D key={group.area} enterAngle={9} exitAngle={-3}>
                  <div className="relative py-5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-6 items-baseline">
                    <dt className="sm:col-span-4">
                      <TextReveal delay={gIdx * 0.03} y={8}>
                        <span className="font-mono text-[0.8125rem] text-[var(--color-dark-muted)] block">
                          {group.area}
                        </span>
                      </TextReveal>
                    </dt>
                    <dd className="sm:col-span-8 flex flex-wrap gap-2">
                      {group.items.map((skill, sIdx) => (
                        <TextReveal key={skill} delay={gIdx * 0.025 + sIdx * 0.02} y={8}>
                          <span className="inline-block px-2.5 py-1 rounded-sm border border-white/12 bg-white/[0.025] text-[0.875rem] font-medium text-[#f4f4f2] hover:bg-white hover:text-[#0f0f0f] hover:border-white transition-colors duration-200 cursor-default">
                            {skill}
                          </span>
                        </TextReveal>
                      ))}
                    </dd>
                    <RuleDraw delay={0.04} className="absolute bottom-0 left-0 right-0 bg-white/12" />
                  </div>
                </ScrollPlane3D>
              ))}
            </dl>
          </ParallaxLayer>

          <ParallaxLayer y={[42, -28]} className="lg:col-span-5 lg:pl-14">
            <ScrollPlane3D enterAngle={10} exitAngle={-3}>
              <MaskReveal delay={0.06} className="mb-5">
                <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.06em] text-[var(--color-dark-muted)]">
                  Education
                </h3>
              </MaskReveal>

              <div className="relative pb-8">
                <TextReveal delay={0.08} y={10}>
                  <div className="flex flex-wrap items-center gap-2.5 font-mono text-[0.8125rem] text-[var(--color-dark-muted)] tabular-nums">
                    <span>{EDUCATION.period}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#f4f4f2]">
                      CGPA <NumberCounter to={7.62} decimals={2} duration={1.15} /> / 10
                    </span>
                  </div>
                </TextReveal>
                <MaskReveal delay={0.12} className="mt-2.5">
                  <p className="font-display text-[1.4375rem] font-bold tracking-[-0.022em] text-[#ffffff] leading-snug">
                    {EDUCATION.degree}
                  </p>
                </MaskReveal>
                <TextReveal delay={0.16} y={10}>
                  <p className="mt-1.5 text-[0.9375rem] text-[var(--color-dark-soft)]">
                    {EDUCATION.school}, {EDUCATION.location}
                  </p>
                </TextReveal>
                <RuleDraw delay={0.14} className="absolute bottom-0 left-0 right-0 bg-white/12" />
              </div>

              <div className="pt-8">
                <MaskReveal delay={0.16} className="mb-5">
                  <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.06em] text-[var(--color-dark-muted)]">
                    Certifications
                  </h3>
                </MaskReveal>
                <ul className="space-y-4">
                  {CERTIFICATIONS.map((cert, idx) => (
                    <li
                      key={cert.title}
                      className="pl-4 border-l border-white/18 hover:border-[var(--color-signal)] transition-colors duration-200"
                    >
                      <MaskReveal delay={0.18 + idx * 0.05}>
                        <p className="text-[1rem] font-semibold text-[#f4f4f2] leading-snug">
                          {cert.title}
                        </p>
                      </MaskReveal>
                      <TextReveal delay={0.22 + idx * 0.05} y={8}>
                        <p className="text-[0.875rem] text-[var(--color-dark-muted)]">{cert.issuer}</p>
                      </TextReveal>
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollPlane3D>
          </ParallaxLayer>
        </div>
      </div>
    </section>
  );
});
