import { memo, useCallback, useEffect, useRef, type MouseEvent } from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'framer-motion';
import { PROJECTS, type ProjectItem } from '../data/portfolio';
import {
  EASE_OUT_EXPO,
  Magnetic,
  MaskReveal,
  RuleDraw,
  SectionHeader,
  TextReveal,
  VIEWPORT_ONCE,
} from './MotionPrimitives';
import { AmbientLiveField } from './LiveEffects';

const ProjectRow = memo(function ProjectRow({
  project,
  idx,
}: {
  project: ProjectItem;
  idx: number;
}) {
  const shouldReduce = useReducedMotion();
  const rectRef = useRef<DOMRect | null>(null);
  const rafRef = useRef(0);
  const pendingRef = useRef<{ x: number; y: number } | null>(null);
  const elRef = useRef<HTMLElement>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseEnter = useCallback((e: MouseEvent<HTMLElement>) => {
    rectRef.current = e.currentTarget.getBoundingClientRect();
  }, []);

  const handleMouseLeave = useCallback(() => {
    rectRef.current = null;
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent<HTMLElement>) => {
    const rect = rectRef.current ?? e.currentTarget.getBoundingClientRect();
    pendingRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = elRef.current;
      const pt = pendingRef.current;
      if (!el || !pt) return;
      el.style.setProperty('--mx', `${pt.x}px`);
      el.style.setProperty('--my', `${pt.y}px`);
    });
  }, []);

  return (
    <motion.article
      ref={elRef}
      data-cursor="VIEW"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseMove={handleMouseMove}
      initial={shouldReduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: 0.68, delay: Math.min(idx * 0.04, 0.12), ease: EASE_OUT_EXPO }}
      className="project-row relative py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start overflow-hidden"
    >
      {/* Subtle pointer-reactive spotlight glow (rAF-throttled CSS vars) */}
      <div aria-hidden="true" className="project-spotlight pointer-events-none absolute inset-0" />

      {/* Top edge shimmering trace on hover */}
      <span
        aria-hidden="true"
        className="project-top-trace pointer-events-none absolute top-0 left-0 right-0 h-px"
      />

      {/* Animated signal-red left accent bar on hover */}
      <span
        aria-hidden="true"
        className="project-accent-bar pointer-events-none hidden lg:block absolute left-0 top-10 bottom-10 w-[2px] bg-[var(--color-signal)]"
      />

      <div className="relative z-10 lg:col-span-5 lg:pl-6 transition-transform duration-300 ease-out project-shift">
        <div className="flex items-baseline gap-4 mb-3">
          <TextReveal delay={0.04} y={14}>
            <span className="font-display text-[2.25rem] md:text-[2.75rem] font-bold leading-none tracking-[-0.04em] text-white/18 tabular-nums transition-colors duration-300 project-index block">
              {project.index}
            </span>
          </TextReveal>
          <TextReveal delay={0.09} y={10}>
            <span className="inline-flex items-center gap-2 font-mono text-[0.75rem] text-[var(--color-dark-muted)]">
              <span
                aria-hidden="true"
                className="project-crosshair inline-block text-[var(--color-signal)]/80 font-mono text-[0.7rem] transition-transform duration-300"
              >
                +
              </span>
              {project.subtitle}
            </span>
          </TextReveal>
        </div>

        <MaskReveal delay={0.06}>
          <h3 className="font-display text-[clamp(2rem,1.5rem+1.8vw,3rem)] font-bold tracking-[-0.032em] leading-[1.04] text-[#ffffff]">
            {project.title}
          </h3>
        </MaskReveal>

        <dl className="relative mt-6 grid grid-cols-3 gap-4 pt-5">
          <RuleDraw delay={0.12} className="absolute top-0 left-0 right-0 bg-white/12" />
          {project.specs.map((spec, sIdx) => (
            <TextReveal key={spec.label} delay={0.14 + sIdx * 0.05} y={10}>
              <div>
                <dt className="font-mono text-[0.6875rem] text-[var(--color-dark-muted)] mb-1">
                  {spec.label}
                </dt>
                <dd className="text-[0.875rem] font-medium text-[#f4f4f2] leading-snug">
                  {spec.value}
                </dd>
              </div>
            </TextReveal>
          ))}
        </dl>

        <TextReveal delay={0.22} y={12}>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="CODE"
              aria-label={`View ${project.title} source code on GitHub`}
              className="group/link inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-[#ffffff] border-b border-white/35 hover:border-[var(--color-signal)] hover:text-[var(--color-signal)] pb-1 transition-colors"
            >
              <span>View on GitHub</span>
              <ArrowUpRight
                size={15}
                className="transition-transform duration-200 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
              />
            </a>

            {project.liveUrl && (
              <Magnetic strength={0.2}>
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cursor="LIVE"
                  aria-label={`Open ${project.title} live project`}
                  className="group/live btn-sweep relative inline-flex items-center justify-center gap-2 min-h-[38px] px-4 py-1.5 text-[0.8125rem] font-semibold text-[#0e0e0e] bg-[#ffffff] rounded-sm overflow-hidden hover:text-white transition-colors duration-200"
                >
                  <span
                    aria-hidden="true"
                    className="btn-sweep-bg absolute inset-0 bg-[var(--color-signal)]"
                  />
                  <span
                    aria-hidden="true"
                    className="relative z-10 flex h-1.5 w-1.5 items-center justify-center"
                  >
                    <span className="sonar-ping-sm absolute inline-flex h-full w-full rounded-full bg-[var(--color-signal)] group-hover/live:bg-white" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--color-signal)] group-hover/live:bg-white transition-colors" />
                  </span>
                  <span className="relative z-10">Live Project</span>
                  <ArrowUpRight
                    size={14}
                    weight="bold"
                    className="relative z-10 transition-transform duration-200 group-hover/live:translate-x-0.5 group-hover/live:-translate-y-0.5"
                  />
                </a>
              </Magnetic>
            )}
          </div>
        </TextReveal>
      </div>

      <div className="relative z-10 lg:col-span-7 lg:border-l lg:border-white/10 lg:pl-12">
        <ul className="space-y-3.5">
          {project.highlights.map((item, hIdx) => (
            <motion.li
              key={item}
              initial={shouldReduce ? false : { opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.5, delay: 0.08 + hIdx * 0.045, ease: EASE_OUT_EXPO }}
              className="flex items-baseline gap-4 text-[0.96875rem] md:text-[1.03125rem] leading-[1.62] text-[var(--color-dark-soft)]"
            >
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)] shrink-0 translate-y-[-2px]"
              />
              <span>{item}</span>
            </motion.li>
          ))}
        </ul>

        <div className="relative mt-7 pt-5 flex flex-wrap gap-2">
          <RuleDraw delay={0.16} className="absolute top-0 left-0 right-0 bg-white/10" />
          {project.stack.map((tech, tIdx) => (
            <TextReveal key={tech} delay={0.18 + tIdx * 0.03} y={8}>
              <span className="inline-block px-2.5 py-1 rounded-sm border border-white/12 bg-white/[0.03] font-mono text-[0.74rem] text-[var(--color-dark-muted)] hover:border-white/35 hover:text-white transition-colors duration-200">
                {tech}
              </span>
            </TextReveal>
          ))}
        </div>
      </div>

      <RuleDraw delay={0.04} className="absolute bottom-0 left-0 right-0 bg-white/14" />
    </motion.article>
  );
});

export const Projects = memo(function Projects() {
  return (
    <section className="relative w-full py-20 md:py-28 overflow-hidden">
      <AmbientLiveField particleCount={38} />
      <div className="relative z-10 max-w-[1280px] mx-auto px-6 md:px-12">
        <SectionHeader title="Selected Work" index="02" tone="dark" />
        <div>
          {PROJECTS.map((project, idx) => (
            <ProjectRow key={project.id} project={project} idx={idx} />
          ))}
        </div>
      </div>
    </section>
  );
});
