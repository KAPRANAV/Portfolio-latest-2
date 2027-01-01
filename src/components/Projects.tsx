import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from '@phosphor-icons/react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { PROJECTS, type ProjectItem } from '../data/portfolio';
import { SectionHeader } from './MotionPrimitives';

const COUNT = PROJECTS.length;

function ProjectCardContent({
  project,
  isActive,
}: {
  project: ProjectItem;
  isActive: boolean;
}) {
  return (
    <div className="flex flex-col h-full justify-between p-6 sm:p-8 lg:p-10">
      <div>
        {/* Card header */}
        <div className="flex items-baseline justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-baseline gap-3 min-w-0">
            <span className="font-mono text-[0.78rem] text-[var(--color-signal)] tabular-nums shrink-0">
              {project.index}
            </span>
            <span className="font-mono text-[0.74rem] text-[var(--color-dark-muted)] truncate">
              {project.subtitle}
            </span>
          </div>
          <span className="font-mono text-[0.68rem] text-white/35 tabular-nums shrink-0">
            {project.index} / {String(COUNT).padStart(2, '0')}
          </span>
        </div>

        {/* Title */}
        <h3 className="mt-5 font-display text-[clamp(1.65rem,1.25rem+1.35vw,2.55rem)] font-bold tracking-[-0.034em] leading-[1.05] text-white">
          {project.title}
        </h3>

        {/* Split specs + highlights */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
          <ul className="md:col-span-7 space-y-2.5">
            {project.highlights.slice(0, 3).map((item) => (
              <li
                key={item}
                className="flex items-baseline gap-3 text-[0.89rem] sm:text-[0.93rem] leading-[1.58] text-[var(--color-dark-soft)]"
              >
                <span aria-hidden="true" className="font-mono text-[0.72rem] text-[var(--color-signal)] shrink-0">
                  —
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <dl className="md:col-span-5 md:border-l md:border-white/10 md:pl-7 space-y-3">
            {project.specs.map((spec) => (
              <div key={spec.label} className="flex items-baseline justify-between md:block gap-2">
                <dt className="font-mono text-[0.67rem] uppercase tracking-[0.05em] text-[var(--color-dark-muted)]">
                  {spec.label}
                </dt>
                <dd className="text-[0.86rem] font-medium text-[#f4f4f2] leading-snug">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Footer: stack + links */}
      <div className="mt-7 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {project.stack.map((tech) => (
            <span
              key={tech}
              className="px-2 py-0.5 rounded-sm border border-white/10 bg-white/[0.025] font-mono text-[0.7rem] text-[var(--color-dark-muted)]"
            >
              {tech}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isActive ? 0 : -1}
            aria-label={`View ${project.title} source code on GitHub`}
            className="group/link inline-flex items-center gap-1 text-[0.82rem] font-medium text-[#f4f4f2] border-b border-white/30 hover:border-[var(--color-signal)] hover:text-white pb-0.5 transition-colors whitespace-nowrap"
          >
            <span>Source</span>
            <ArrowUpRight
              size={13}
              className="transition-transform duration-200 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
            />
          </a>

          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={isActive ? 0 : -1}
              aria-label={`Open ${project.title} live demo`}
              className="group/live inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3.5 py-1 text-[0.8rem] font-semibold text-[#0f0f0f] bg-white rounded-sm hover:bg-[var(--color-signal)] hover:text-white active:scale-[0.96] transition-all duration-200 whitespace-nowrap"
            >
              <span>Live Demo</span>
              <ArrowUpRight
                size={13}
                weight="bold"
                className="transition-transform duration-200 group-hover/live:translate-x-0.5 group-hover/live:-translate-y-0.5"
              />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

interface CarouselCard3DProps {
  project: ProjectItem;
  index: number;
  activePos: MotionValue<number>;
  isActive: boolean;
  onSelect: (index: number) => void;
}

const CarouselCard3D = memo(function CarouselCard3D({
  project,
  index,
  activePos,
  isActive,
  onSelect,
}: CarouselCard3DProps) {
  // Distance from active center card (negative = left side, positive = right side)
  const diff = useTransform(activePos, (pos) => index - pos);
  const absDiff = useTransform(diff, (d) => Math.abs(d));

  const x = useTransform(diff, [-3, -2, -1, 0, 1, 2, 3], ['-96%', '-80%', '-58%', '0%', '58%', '80%', '96%']);
  const z = useTransform(absDiff, [0, 1, 2, 3], [0, -190, -340, -460]);
  const rotateY = useTransform(diff, [-2, -1, 0, 1, 2], [42, 27, 0, -27, -42]);
  const scale = useTransform(absDiff, [0, 1, 2, 3], [1, 0.82, 0.68, 0.58]);
  // Fade out completely past immediate ±1 neighbors so no ghost text bleeds behind side cards
  const opacity = useTransform(absDiff, [0, 0.9, 1.35], [1, 0.42, 0]);
  const zIndex = useTransform(absDiff, (d) => Math.round(40 - d * 10));
  const pointerEvents = useTransform(absDiff, (d) => (d <= 1.35 ? 'auto' : 'none'));

  return (
    <motion.div
      style={{
        x,
        z,
        rotateY,
        scale,
        opacity,
        zIndex,
        pointerEvents,
      }}
      onClick={(e) => {
        if (!isActive) {
          e.stopPropagation();
          onSelect(index);
        }
      }}
      aria-hidden={!isActive}
      className={`absolute left-1/2 top-1/2 -ml-[min(46vw,385px)] -mt-[225px] w-[min(92vw,770px)] min-h-[450px] rounded-lg border transition-colors duration-300 will-change-transform ${
        isActive
          ? 'bg-[#151515] border-white/20 shadow-[0_30px_90px_-24px_rgba(0,0,0,0.88)]'
          : 'bg-[#121212] border-white/10 hover:border-white/26 cursor-pointer'
      }`}
    >
      {/* Subtle top edge highlight for crisp physical slab depth */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-6 top-0 h-px transition-opacity duration-300 ${
          isActive
            ? 'bg-gradient-to-r from-transparent via-white/35 to-transparent opacity-100'
            : 'opacity-0'
        }`}
      />
      <div className={isActive ? 'h-full' : 'h-full pointer-events-none'}>
        <ProjectCardContent project={project} isActive={isActive} />
      </div>
    </motion.div>
  );
});

export const Projects = memo(function Projects({ onScrollToY }: { onScrollToY?: (y: number) => void }) {
  const shouldReduce = useReducedMotion();

  // Desktop pinned scroll-driven 3D coverflow stage
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end end'],
  });
  const activePos = useTransform(scrollYProgress, [0, 1], [0, COUNT - 1]);
  const barScaleX = useTransform(scrollYProgress, [0, 1], [1 / COUNT, 1]);
  const ghostX = useTransform(scrollYProgress, [0, 1], ['10%', '-10%']);
  const ghostY = useTransform(scrollYProgress, [0, 1], [34, -34]);

  const [activeIndex, setActiveIndex] = useState(0);

  useMotionValueEvent(activePos, 'change', (latest) => {
    const rounded = Math.max(0, Math.min(COUNT - 1, Math.round(latest)));
    setActiveIndex((prev) => (prev === rounded ? prev : rounded));
  });

  // Scroll smoothly to the exact scroll stop corresponding to a project card
  const scrollToProject = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(COUNT - 1, idx));
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const sectionTop = rect.top + window.scrollY;
    const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetY = sectionTop + (clamped / (COUNT - 1)) * maxScroll;
    if (onScrollToY) onScrollToY(targetY);
    else window.scrollTo({ top: targetY, behavior: 'smooth' });
  }, [onScrollToY]);

  // Horizontal pointer drag on desktop deck
  const dragStartX = useRef<number | null>(null);
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    // Don't hijack clicks on links or buttons inside cards
    if ((e.target as HTMLElement).closest('a, button')) return;
    dragStartX.current = e.clientX;
  }, []);

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragStartX.current === null) return;
      const dx = e.clientX - dragStartX.current;
      dragStartX.current = null;
      if (Math.abs(dx) > 52) {
        scrollToProject(activeIndex + (dx < 0 ? 1 : -1));
      }
    },
    [activeIndex, scrollToProject]
  );

  // Keyboard arrow navigation when stage is focused
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollToProject(activeIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollToProject(activeIndex - 1);
      }
    },
    [activeIndex, scrollToProject]
  );

  // Mobile native horizontal scroll-snap carousel
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const [mobileIndex, setMobileIndex] = useState(0);

  useEffect(() => {
    const track = mobileTrackRef.current;
    if (!track) return;
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const cards = track.children;
        if (!cards.length) return;
        const center = track.scrollLeft + track.clientWidth / 2;
        let closest = 0;
        let best = Infinity;
        for (let i = 0; i < cards.length; i++) {
          const card = cards[i] as HTMLElement;
          const cardCenter = card.offsetLeft + card.offsetWidth / 2;
          const dist = Math.abs(center - cardCenter);
          if (dist < best) {
            best = dist;
            closest = i;
          }
        }
        setMobileIndex((prev) => (prev === closest ? prev : closest));
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
    };
  }, []);

  const scrollMobileTo = useCallback((idx: number) => {
    const track = mobileTrackRef.current;
    const clamped = Math.max(0, Math.min(COUNT - 1, idx));
    const card = track?.children[clamped] as HTMLElement | undefined;
    if (!track || !card) return;
    track.scrollTo({
      left: card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, []);

  if (shouldReduce) {
    return (
      <section className="w-full py-24 md:py-32">
        <div className="max-w-[1280px] mx-auto px-6 md:px-12">
          <SectionHeader title="Selected Work" index="02" tone="dark" parallax className="mb-10" />
          <div className="grid grid-cols-1 gap-8">
            {PROJECTS.map((project) => (
              <div
                key={project.id}
                className="rounded-lg border border-white/12 bg-[#141414]"
              >
                <ProjectCardContent project={project} isActive />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative w-full overflow-x-clip">
      {/* Desktop pinned 3D scroll-driven + interactive carousel */}
      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        aria-label="Selected Work 3D carousel"
        className="hidden lg:block relative w-full h-[300svh] outline-none"
      >
        <div className="sticky top-0 h-[100svh] w-full flex flex-col justify-between pt-20 pb-10 overflow-hidden">
          {/* Deep parallax watermark gliding smoothly behind the 3D card deck */}
          <motion.span
            aria-hidden="true"
            style={{ x: ghostX, y: ghostY }}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display font-bold uppercase text-[clamp(10rem,20vw,22rem)] leading-none tracking-[-0.06em] text-white/[0.028] whitespace-nowrap select-none will-change-transform z-0"
          >
            Work
          </motion.span>

          <div className="relative z-10 max-w-[1280px] w-full mx-auto px-12">
            <SectionHeader title="Selected Work" index="02" tone="dark" parallax />
          </div>

          {/* 3D Perspective Deck — perspective directly on card parent so both 3D depth and side-card clicks are exact */}
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            className="relative flex-1 w-full flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
          >
            <div style={{ perspective: '1450px' }} className="relative w-full h-[470px]">
              {PROJECTS.map((project, idx) => (
                <CarouselCard3D
                  key={project.id}
                  project={project}
                  index={idx}
                  activePos={activePos}
                  isActive={activeIndex === idx}
                  onSelect={scrollToProject}
                />
              ))}
            </div>
          </div>

          {/* Minimal interactive control rail */}
          <div className="max-w-[1280px] w-full mx-auto px-12">
            <div className="flex items-center justify-between gap-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollToProject(activeIndex - 1)}
                  disabled={activeIndex === 0}
                  aria-label="Previous project"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 text-white/80 hover:border-white/45 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ArrowLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToProject(activeIndex + 1)}
                  disabled={activeIndex === COUNT - 1}
                  aria-label="Next project"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 text-white/80 hover:border-white/45 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ArrowRight size={15} />
                </button>
              </div>

              <div className="flex items-center gap-2" role="tablist" aria-label="Select project">
                {PROJECTS.map((p, idx) => {
                  const selected = activeIndex === idx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => scrollToProject(idx)}
                      className={`px-3 py-1 rounded-sm font-mono text-[0.74rem] tabular-nums transition-colors cursor-pointer ${
                        selected
                          ? 'bg-white text-[#0f0f0f] font-medium'
                          : 'text-[var(--color-dark-muted)] hover:text-white'
                      }`}
                    >
                      {p.index}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 w-[180px] lg:mr-32">
                <div className="relative flex-1 h-px bg-white/15 overflow-hidden">
                  <motion.div
                    style={{ scaleX: barScaleX }}
                    className="absolute inset-0 origin-left bg-[var(--color-signal)]"
                  />
                </div>
                <span className="font-mono text-[0.72rem] text-[var(--color-dark-muted)] tabular-nums shrink-0">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(COUNT).padStart(2, '0')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet (< lg): Smooth touch-swipeable horizontal carousel */}
      <div className="lg:hidden relative w-full py-20 overflow-x-clip">
        <div className="max-w-[1280px] mx-auto px-6">
          <SectionHeader title="Selected Work" index="02" tone="dark" parallax className="mb-8" />
        </div>

        <div
          ref={mobileTrackRef}
          className="no-scrollbar flex gap-4 overflow-x-auto snap-x snap-mandatory px-6 pb-2"
        >
          {PROJECTS.map((project, idx) => (
            <div
              key={project.id}
              className={`snap-center shrink-0 w-[86vw] max-w-[480px] rounded-lg border transition-colors duration-200 ${
                mobileIndex === idx
                  ? 'bg-[#151515] border-white/22'
                  : 'bg-[#121212] border-white/10'
              }`}
            >
              <ProjectCardContent project={project} isActive />
            </div>
          ))}
        </div>

        <div className="max-w-[1280px] mx-auto px-6 mt-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollMobileTo(mobileIndex - 1)}
              disabled={mobileIndex === 0}
              aria-label="Previous project"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 text-white/80 disabled:opacity-30 cursor-pointer"
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => scrollMobileTo(mobileIndex + 1)}
              disabled={mobileIndex === COUNT - 1}
              aria-label="Next project"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 text-white/80 disabled:opacity-30 cursor-pointer"
            >
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {PROJECTS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                aria-label={`Show project ${p.index}`}
                onClick={() => scrollMobileTo(idx)}
                className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                  mobileIndex === idx ? 'w-6 bg-[var(--color-signal)]' : 'w-1.5 bg-white/25'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
