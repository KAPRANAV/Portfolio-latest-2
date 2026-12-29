import { memo, useCallback, useRef, type PointerEvent } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import cutoutImg from '../media/pranav-cutout.webp';
import { PROFILE } from '../data/portfolio';
import { SectionHeader, TextReveal } from './MotionPrimitives';

const LEAD_TEXT = PROFILE.summary;
const PARA_2 =
  'I completed my Diploma in Computer Engineering at MGM Polytechnic College, followed by hands-on internships at White Track Technologies and Luminar Technolab. Those experiences gave me practical footing across responsive frontend interfaces, REST API development, and MongoDB data modeling.';
const PARA_3 =
  'I like turning useful ideas into working products—spanning full-stack web apps, practical AI tools, and interactive 3D experiences. Recently that has meant building StudyAI, a local-embedding RAG document assistant with Python and ChromaDB, and Three.js portfolios exploring physics and virtual desktop interfaces.';
const MARQUEE_ITEMS = ['MERN STACK', 'AI TOOLS', '3D WEB', 'THREE.JS', 'TYPESCRIPT', 'RAG SYSTEMS'];

interface ScrollWordProps {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
}

function ScrollWord({ word, progress, range }: ScrollWordProps) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  const y = useTransform(progress, range, [10, 0]);
  return (
    <motion.span style={{ opacity, y }} className="inline-block mr-[0.26em]">
      {word}
    </motion.span>
  );
}

interface ScrollParagraphProps {
  text: string;
  progress: MotionValue<number>;
  range: [number, number];
  className: string;
}

function ScrollParagraph({ text, progress, range, className }: ScrollParagraphProps) {
  const shouldReduce = useReducedMotion();
  if (shouldReduce) {
    return <p className={className}>{text}</p>;
  }

  const words = text.split(' ');
  const [start, end] = range;
  const span = end - start;
  const wordWindow = Math.max(0.03, span * 0.28);

  return (
    <p className={className}>
      {words.map((word, idx) => {
        const wStart = start + (idx / Math.max(words.length, 1)) * (span - wordWindow);
        const wEnd = Math.min(end, wStart + wordWindow);
        return <ScrollWord key={`${word}-${idx}`} word={word} progress={progress} range={[wStart, wEnd]} />;
      })}
    </p>
  );
}

function MobileScrollBlock({
  text,
  className,
}: {
  text: string;
  className: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 96%', 'start 60%'],
  });

  return (
    <div ref={ref}>
      <ScrollParagraph text={text} progress={scrollYProgress} range={[0, 1]} className={className} />
    </div>
  );
}

export const About = memo(function About() {
  const shouldReduce = useReducedMotion();

  // Desktop pinned scrollytelling stage — bind directly to scrollYProgress so Lenis
  // smooths once instead of double-smoothing with a trailing spring lag.
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: progress } = useScroll({
    target: stageRef,
    offset: ['start 65%', 'end end'],
  });

  // Live pointer micro-parallax for the cutout portrait (desktop mouse only)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const tiltX = useSpring(mouseX, { stiffness: 120, damping: 20, mass: 0.6 });
  const tiltY = useSpring(mouseY, { stiffness: 120, damping: 20, mass: 0.6 });

  const handleStagePointer = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (shouldReduce || e.pointerType !== 'mouse') return;
      const nx = e.clientX / (window.innerWidth || 1) - 0.5;
      const ny = e.clientY / (window.innerHeight || 1) - 0.5;
      mouseX.set(nx * 18);
      mouseY.set(ny * 12);
    },
    [shouldReduce, mouseX, mouseY]
  );

  const handleStageLeave = useCallback(() => {
    mouseX.set(0);
    mouseY.set(0);
  }, [mouseX, mouseY]);

  // Portrait special reveal (0.00 -> 0.26) — pure GPU transform/opacity/clip-path
  const clipInsetTop = useTransform(progress, [0.02, 0.26], [100, 0]);
  const portraitClip = useTransform(clipInsetTop, (v) => `inset(${v}% 0% 0% 0%)`);
  const scanTop = useTransform(progress, [0.02, 0.26], ['100%', '0%']);
  const scanOpacity = useTransform(progress, [0.0, 0.04, 0.24, 0.3], [0, 1, 1, 0]);
  const imgOpacity = useTransform(progress, [0.04, 0.28], [0.55, 1]);
  const portraitInnerScale = useTransform(progress, [0.02, 0.3], [1.12, 1]);

  // Portrait moves from dramatic center hero to left anchor column (0.28 -> 0.45)
  const portraitX = useTransform(progress, [0.28, 0.45], ['0vw', '-24vw']);
  const portraitScale = useTransform(progress, [0.28, 0.45], [1.05, 0.9]);
  const haloOpacity = useTransform(progress, [0.04, 0.24, 0.45], [0, 0.9, 0.55]);
  const ringRotate = useTransform(progress, [0, 1], [-28, 120]);
  const ringScale = useTransform(progress, [0.04, 0.28, 0.45], [0.78, 1, 0.86]);
  const ringOpacity = useTransform(progress, [0.04, 0.22, 0.45], [0, 0.75, 0.42]);
  const shadowScaleX = useTransform(progress, [0.06, 0.28, 0.45], [0.4, 1, 0.82]);
  const shadowOpacity = useTransform(progress, [0.06, 0.28], [0, 0.22]);

  // Background oversized editorial typography behind the cutout silhouette
  const ghostTopX = useTransform(progress, [0, 0.45, 1], ['-18%', '0%', '-10%']);
  const ghostBottomX = useTransform(progress, [0, 0.45, 1], ['18%', '0%', '10%']);
  const ghostOpacity = useTransform(progress, [0.02, 0.2, 0.42, 0.5], [0, 0.095, 0.048, 0.03]);

  // Intro cue under portrait before details appear
  const cueOpacity = useTransform(progress, [0.18, 0.26, 0.33, 0.39], [0, 1, 1, 0]);
  const cueY = useTransform(progress, [0.18, 0.26, 0.39], [16, 0, -14]);

  // Header & rule draw synced to scroll
  const headerY = useTransform(progress, [0.26, 0.39], ['105%', '0%']);
  const headerOpacity = useTransform(progress, [0.26, 0.36], [0, 1]);
  const ruleScaleX = useTransform(progress, [0.28, 0.44], [0, 1]);

  // Right-column metadata & bottom rule
  const detailsFade = useTransform(progress, [0.36, 0.46], [0, 1]);
  const detailsY = useTransform(progress, [0.36, 0.48], [26, 0]);
  const footerRuleScaleX = useTransform(progress, [0.78, 0.88], [0, 1]);
  const metaOpacity = useTransform(progress, [0.81, 0.91], [0, 1]);
  const metaY = useTransform(progress, [0.81, 0.91], [16, 0]);

  // Stage progress & bottom ticker
  const tickerX = useTransform(progress, [0, 1], ['0%', '-20%']);
  const stageBarScaleX = useTransform(progress, [0, 1], [0, 1]);

  // Mobile portrait scroll reveal — direct scroll mapping for 1:1 native touch tracking
  const mobilePortraitRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: mobileP } = useScroll({
    target: mobilePortraitRef,
    offset: ['start 86%', 'center 42%'],
  });
  const mClipTop = useTransform(mobileP, [0, 0.85], [100, 0]);
  const mClip = useTransform(mClipTop, (v) => `inset(${v}% 0% 0% 0%)`);
  const mScanTop = useTransform(mobileP, [0, 0.85], ['100%', '0%']);
  const mScanOpacity = useTransform(mobileP, [0, 0.1, 0.78, 0.95], [0, 1, 1, 0]);
  const mOpacity = useTransform(mobileP, [0.05, 0.88], [0.55, 1]);
  const mScale = useTransform(mobileP, [0, 0.9], [1.1, 1]);
  const mGhostX = useTransform(mobileP, [0, 1], ['-12%', '4%']);

  const mobileMetaRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: mMetaScaleX } = useScroll({
    target: mobileMetaRef,
    offset: ['start 90%', 'center 62%'],
  });

  const repeatedMarquee = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS];

  if (shouldReduce) {
    return (
      <section className="w-full py-20 md:py-28">
        <div className="max-w-[1280px] mx-auto px-6 md:px-12">
          <div className="flex items-baseline justify-between pb-6 border-b border-black/14 mb-12">
            <h2 className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.35rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[var(--color-ink)]">
              About Me
            </h2>
            <span className="font-mono text-[0.78125rem] text-[var(--color-ink-muted)] tabular-nums">
              01
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
            <div className="lg:col-span-5 flex justify-center">
              <img
                src={cutoutImg}
                alt={`Cutout portrait of ${PROFILE.name}`}
                className="w-full max-w-[400px] h-auto object-contain select-none drop-shadow-[0_24px_38px_rgba(15,15,15,0.16)]"
              />
            </div>
            <div className="lg:col-span-7 space-y-6 max-w-[58ch]">
              <p className="text-[1.25rem] md:text-[1.5rem] leading-[1.42] font-medium text-[var(--color-ink)]">
                {LEAD_TEXT}
              </p>
              <p className="text-[1rem] md:text-[1.0625rem] leading-[1.72] text-[var(--color-ink-soft)]">
                {PARA_2}
              </p>
              <p className="text-[1rem] md:text-[1.0625rem] leading-[1.72] text-[var(--color-ink-soft)]">
                {PARA_3}
              </p>
              <div className="pt-6 border-t border-black/12 grid grid-cols-1 sm:grid-cols-2 gap-6 font-mono text-[0.8125rem]">
                <div>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)] mb-1">
                    Based in
                  </span>
                  <span className="text-[var(--color-ink)] font-medium">{PROFILE.location}</span>
                </div>
                <div>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)] mb-1">
                    Focus
                  </span>
                  <span className="text-[var(--color-ink)] font-medium">
                    MERN Stack, AI Tools &amp; 3D Web
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative w-full">
      {/* Desktop pinned scroll-choreography stage */}
      <div
        ref={stageRef}
        onPointerMove={handleStagePointer}
        onPointerLeave={handleStageLeave}
        className="hidden lg:block relative w-full h-[290svh]"
      >
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col justify-between pt-20">
          {/* Giant oversized dual-line typography behind the cutout portrait */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center overflow-hidden select-none z-0"
          >
            <motion.span
              style={{ x: ghostTopX, opacity: ghostOpacity }}
              className="font-display font-bold uppercase text-[clamp(8.5rem,17vw,17rem)] leading-[0.82] tracking-[-0.06em] text-[#0f0f0f] whitespace-nowrap will-change-transform"
            >
              About
            </motion.span>
            <motion.span
              style={{ x: ghostBottomX, opacity: ghostOpacity }}
              className="font-display font-bold uppercase text-[clamp(8.5rem,17vw,17rem)] leading-[0.82] tracking-[-0.06em] text-[#0f0f0f] whitespace-nowrap will-change-transform"
            >
              Pranav
            </motion.span>
          </div>

          {/* Top rail: Scroll-driven header & hairline */}
          <div className="relative z-20 max-w-[1280px] w-full mx-auto px-12 pt-2">
            <div className="flex items-baseline justify-between gap-4 pb-4 overflow-hidden">
              <motion.h2
                style={{ y: headerY, opacity: headerOpacity }}
                className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.1rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[var(--color-ink)] will-change-transform"
              >
                About Me
              </motion.h2>
              <motion.div
                style={{ opacity: headerOpacity }}
                className="flex items-center gap-2.5 shrink-0"
              >
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)]" />
                <span className="font-mono text-[0.78125rem] text-[var(--color-ink-muted)] tabular-nums">
                  01
                </span>
              </motion.div>
            </div>
            <div className="relative h-px w-full bg-black/8 overflow-hidden">
              <motion.div
                style={{ scaleX: ruleScaleX }}
                className="absolute inset-0 origin-left bg-black/18 will-change-transform"
              />
              <motion.div
                style={{ scaleX: stageBarScaleX }}
                className="absolute inset-0 origin-left bg-[var(--color-signal)] will-change-transform"
              />
            </div>
          </div>

          {/* Center interactive stage: cutout portrait glides center -> left while details illuminate */}
          <div className="relative flex-1 w-full max-w-[1280px] mx-auto px-12 flex items-center">
            {/* Cutout portrait layer (no box, pure background-removed silhouette) */}
            <motion.div
              style={{ x: portraitX, scale: portraitScale }}
              className="pointer-events-none absolute left-1/2 bottom-0 -translate-x-1/2 z-20 flex flex-col items-center justify-end h-full will-change-transform"
            >
              <div className="relative flex items-end justify-center w-[clamp(300px,31vw,460px)] h-[min(74svh,640px)]">
                {/* Soft editorial radial studio halo behind silhouette (no blur shader pass) */}
                <motion.div
                  aria-hidden="true"
                  style={{ opacity: haloOpacity }}
                  className="absolute top-[10%] left-1/2 -translate-x-1/2 w-[108%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(209,56,34,0.12)_0%,rgba(15,15,15,0.05)_36%,transparent_68%)] -z-10"
                />

                {/* Counter-rotating live ambient outer orbit ring */}
                <span
                  aria-hidden="true"
                  className="orbit-slow-reverse pointer-events-none absolute top-[2%] left-1/2 -translate-x-1/2 w-[92%] max-w-[388px] aspect-square rounded-full border border-dashed border-black/10 -z-10"
                />

                {/* Rotating architectural thin orbital ring behind head/shoulders */}
                <motion.svg
                  aria-hidden="true"
                  viewBox="0 0 240 240"
                  style={{ rotate: ringRotate, scale: ringScale, opacity: ringOpacity }}
                  className="absolute top-[6%] left-1/2 -translate-x-1/2 w-[82%] max-w-[340px] aspect-square -z-10 will-change-transform"
                >
                  <circle
                    cx="120"
                    cy="120"
                    r="112"
                    fill="none"
                    stroke="rgba(15,15,15,0.16)"
                    strokeWidth="1"
                    strokeDasharray="6 6"
                  />
                  <circle
                    cx="120"
                    cy="120"
                    r="96"
                    fill="none"
                    stroke="rgba(209,56,34,0.28)"
                    strokeWidth="0.9"
                    strokeDasharray="110 180"
                  />
                  <circle cx="120" cy="8" r="3.2" fill="#d13822" />
                </motion.svg>

                {/* Grounded contact shadow beneath the cutout torso (radial gradient, zero blur pass) */}
                <motion.div
                  aria-hidden="true"
                  style={{ scaleX: shadowScaleX, opacity: shadowOpacity }}
                  className="absolute bottom-[-6px] left-1/2 -translate-x-1/2 w-[82%] h-12 rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(15,15,15,0.85)_0%,rgba(15,15,15,0.28)_42%,transparent_72%)] -z-10"
                />

                {/* Clipped reveal container + signal-red laser scan line + live mouse micro-parallax */}
                <motion.div
                  style={{ x: tiltX, y: tiltY }}
                  className="relative w-full h-full flex items-end justify-center overflow-hidden will-change-transform"
                >
                  <motion.div
                    style={{ clipPath: portraitClip }}
                    className="relative w-full h-full flex items-end justify-center will-change-[clip-path]"
                  >
                    <motion.img
                      src={cutoutImg}
                      alt={`Isolated cutout portrait of ${PROFILE.name}`}
                      decoding="async"
                      style={{ scale: portraitInnerScale, opacity: imgOpacity }}
                      className="w-full h-full object-contain object-bottom select-none origin-bottom will-change-transform"
                    />
                  </motion.div>

                  {/* Glowing signal-red reveal scanner hairline */}
                  <motion.div
                    aria-hidden="true"
                    style={{ top: scanTop, opacity: scanOpacity }}
                    className="pointer-events-none absolute left-0 right-0 h-[2px] bg-[var(--color-signal)] shadow-[0_0_20px_3px_rgba(209,56,34,0.65)] z-30 will-change-[top,opacity]"
                  >
                    <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[var(--color-signal)]/25 to-transparent" />
                  </motion.div>
                </motion.div>
              </div>
            </motion.div>

            {/* Centered editorial scroll cue shown right after cutout reveal */}
            <motion.div
              aria-hidden="true"
              style={{ opacity: cueOpacity, y: cueY }}
              className="pointer-events-none absolute bottom-10 right-14 z-20 flex items-center gap-3 font-mono text-[0.72rem] uppercase tracking-[0.14em] text-[var(--color-ink-muted)] will-change-transform"
            >
              <span className="relative flex h-2 w-2 items-center justify-center">
                <span className="sonar-ping absolute inline-flex h-full w-full rounded-full bg-[var(--color-signal)]" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--color-signal)]" />
              </span>
              <span>Keep scrolling</span>
            </motion.div>

            {/* Right column: All details revealed continuously word-by-word via scroll progress */}
            <motion.div
              style={{ opacity: detailsFade, y: detailsY }}
              className="relative z-10 ml-auto w-full lg:w-[56%] xl:w-[55%] space-y-5 xl:space-y-6 py-4 will-change-transform"
            >
              <ScrollParagraph
                text={LEAD_TEXT}
                progress={progress}
                range={[0.41, 0.56]}
                className="text-[clamp(1.2rem,1.05rem+0.7vw,1.52rem)] leading-[1.38] font-medium tracking-[-0.018em] text-[var(--color-ink)]"
              />

              <ScrollParagraph
                text={PARA_2}
                progress={progress}
                range={[0.54, 0.69]}
                className="text-[0.96875rem] xl:text-[1.03125rem] leading-[1.68] text-[var(--color-ink-soft)]"
              />

              <ScrollParagraph
                text={PARA_3}
                progress={progress}
                range={[0.67, 0.82]}
                className="text-[0.96875rem] xl:text-[1.03125rem] leading-[1.68] text-[var(--color-ink-soft)]"
              />

              <div className="relative pt-5 grid grid-cols-2 gap-6 font-mono text-[0.8125rem]">
                <motion.div
                  aria-hidden="true"
                  style={{ scaleX: footerRuleScaleX }}
                  className="absolute top-0 left-0 right-0 h-px bg-black/14 origin-left will-change-transform"
                />
                <motion.div style={{ opacity: metaOpacity, y: metaY }}>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.06em] text-[var(--color-ink-muted)] mb-1">
                    Based in
                  </span>
                  <span className="text-[var(--color-ink)] font-medium">{PROFILE.location}</span>
                </motion.div>
                <motion.div style={{ opacity: metaOpacity, y: metaY }}>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.06em] text-[var(--color-ink-muted)] mb-1">
                    Focus
                  </span>
                  <span className="text-[var(--color-ink)] font-medium">
                    MERN Stack, AI Tools &amp; 3D Web
                  </span>
                </motion.div>
              </div>
            </motion.div>
          </div>

          {/* Bottom scroll-linked horizontal kinetic ticker (no sticky backdrop-blur) */}
          <div
            aria-hidden="true"
            className="relative z-20 w-full border-t border-black/10 bg-[#f9f9f7]/95 py-3.5 overflow-hidden select-none"
          >
            <motion.div
              style={{ x: tickerX }}
              className="flex items-center gap-10 whitespace-nowrap will-change-transform"
            >
              {repeatedMarquee.map((item, idx) => (
                <div key={`${item}-${idx}`} className="flex items-center gap-10">
                  <span className="font-display font-bold uppercase text-[1rem] tracking-[0.08em] text-black/26">
                    {item}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)]/75 shrink-0" />
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet (< lg): Clean vertical scroll-driven reveal flow */}
      <div className="lg:hidden relative w-full py-20 overflow-x-clip">
        <div className="max-w-[1280px] mx-auto px-6">
          <SectionHeader title="About Me" index="01" tone="light" className="mb-10" />

          {/* Cutout portrait reveal block */}
          <div
            ref={mobilePortraitRef}
            className="relative w-full min-h-[62svh] flex items-end justify-center overflow-hidden mb-12"
          >
            <motion.span
              aria-hidden="true"
              style={{ x: mGhostX }}
              className="pointer-events-none absolute top-[18%] left-0 right-0 text-center font-display font-bold uppercase text-[clamp(3.8rem,19vw,7rem)] leading-none tracking-[-0.06em] text-black/[0.06] whitespace-nowrap select-none"
            >
              Pranav
            </motion.span>

            <div
              aria-hidden="true"
              className="absolute top-[12%] left-1/2 -translate-x-1/2 w-[92%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(209,56,34,0.11)_0%,rgba(15,15,15,0.04)_38%,transparent_68%)]"
            />

            <div className="relative w-full max-w-[340px] aspect-[4/5] flex items-end justify-center overflow-hidden">
              <motion.div
                style={{ clipPath: mClip }}
                className="relative w-full h-full flex items-end justify-center will-change-[clip-path]"
              >
                <motion.img
                  src={cutoutImg}
                  alt={`Isolated cutout portrait of ${PROFILE.name}`}
                  decoding="async"
                  style={{ scale: mScale, opacity: mOpacity }}
                  className="w-full h-full object-contain object-bottom select-none origin-bottom will-change-transform"
                />
              </motion.div>

              <motion.div
                aria-hidden="true"
                style={{ top: mScanTop, opacity: mScanOpacity }}
                className="pointer-events-none absolute left-0 right-0 h-[2px] bg-[var(--color-signal)] shadow-[0_0_16px_2px_rgba(209,56,34,0.65)] z-20"
              />
            </div>
          </div>

          {/* All details animate word-by-word with scroll */}
          <div className="space-y-6 max-w-[58ch]">
            <MobileScrollBlock
              text={LEAD_TEXT}
              className="text-[1.2rem] sm:text-[1.35rem] leading-[1.42] font-medium tracking-[-0.016em] text-[var(--color-ink)]"
            />
            <MobileScrollBlock
              text={PARA_2}
              className="text-[0.98rem] leading-[1.72] text-[var(--color-ink-soft)]"
            />
            <MobileScrollBlock
              text={PARA_3}
              className="text-[0.98rem] leading-[1.72] text-[var(--color-ink-soft)]"
            />

            <div ref={mobileMetaRef} className="relative pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 font-mono text-[0.8125rem]">
              <motion.div
                aria-hidden="true"
                style={{ scaleX: mMetaScaleX }}
                className="absolute top-0 left-0 right-0 h-px bg-black/14 origin-left"
              />
              <TextReveal delay={0.04}>
                <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)] mb-1">
                  Based in
                </span>
                <span className="text-[var(--color-ink)] font-medium">{PROFILE.location}</span>
              </TextReveal>
              <TextReveal delay={0.1}>
                <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)] mb-1">
                  Focus
                </span>
                <span className="text-[var(--color-ink)] font-medium">
                  MERN Stack, AI Tools &amp; 3D Web
                </span>
              </TextReveal>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
