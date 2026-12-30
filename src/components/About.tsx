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

interface ScrollWordProps {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
}

function ScrollWord({ word, progress, range }: ScrollWordProps) {
  const opacity = useTransform(progress, range, [0.18, 1]);
  const y = useTransform(progress, range, [8, 0]);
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

  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: progress } = useScroll({
    target: stageRef,
    offset: ['start 65%', 'end end'],
  });

  // Subtle physical 3D tilt following desktop pointer
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const tiltRY = useSpring(pointerX, { stiffness: 120, damping: 22, mass: 0.6 });
  const tiltRX = useSpring(pointerY, { stiffness: 120, damping: 22, mass: 0.6 });

  const handleStagePointer = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (shouldReduce || e.pointerType !== 'mouse') return;
      const nx = e.clientX / (window.innerWidth || 1) - 0.5;
      const ny = e.clientY / (window.innerHeight || 1) - 0.5;
      pointerX.set(nx * 14);
      pointerY.set(-ny * 9);
    },
    [shouldReduce, pointerX, pointerY]
  );

  const handleStageLeave = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  // True 3D spatial reveal (0.00 -> 0.28): portrait hinges upright from perspective depth
  const portraitRotateX = useTransform(progress, [0.02, 0.28], [18, 0]);
  const portraitLiftY = useTransform(progress, [0.02, 0.28], [68, 0]);
  const portraitOpacity = useTransform(progress, [0.0, 0.22], [0.22, 1]);
  const portraitInnerScale = useTransform(progress, [0.02, 0.28], [0.92, 1]);

  // Subtle architectural backplane frame tilts behind the cutout in real 3D space
  const frameRotateY = useTransform(progress, [0.02, 0.3, 0.48], [18, 0, -6]);
  const frameRotateX = useTransform(progress, [0.02, 0.3], [10, 0]);
  const frameOpacity = useTransform(progress, [0.02, 0.22, 0.48], [0, 0.9, 0.7]);
  const frameScale = useTransform(progress, [0.02, 0.28], [0.88, 1]);

  // Portrait glides smoothly from center to left reading anchor (0.28 -> 0.45)
  const portraitX = useTransform(progress, [0.28, 0.45], ['0vw', '-24vw']);
  const portraitScale = useTransform(progress, [0.28, 0.45], [1.04, 0.92]);
  const portraitTurnY = useTransform(progress, [0.28, 0.46], [0, 7]);

  // Quiet background editorial type at deeper Z plane (multi-axis parallax)
  const ghostTopX = useTransform(progress, [0, 0.45, 1], ['-14%', '0%', '-8%']);
  const ghostBottomX = useTransform(progress, [0, 0.45, 1], ['14%', '0%', '8%']);
  const ghostY = useTransform(progress, [0, 1], [44, -44]);
  const frameY = useTransform(progress, [0, 1], [26, -26]);
  const ghostOpacity = useTransform(progress, [0.02, 0.22, 0.44, 0.55], [0, 0.075, 0.04, 0.025]);

  // Header & rules
  const headerY = useTransform(progress, [0.26, 0.39], ['105%', '0%']);
  const headerOpacity = useTransform(progress, [0.26, 0.36], [0, 1]);
  const ruleScaleX = useTransform(progress, [0.28, 0.44], [0, 1]);
  const stageBarScaleX = useTransform(progress, [0, 1], [0, 1]);

  // Right-column details reveal
  const detailsFade = useTransform(progress, [0.36, 0.46], [0, 1]);
  const detailsY = useTransform(progress, [0.36, 0.48], [24, 0]);
  const footerRuleScaleX = useTransform(progress, [0.78, 0.88], [0, 1]);
  const metaOpacity = useTransform(progress, [0.81, 0.91], [0, 1]);
  const metaY = useTransform(progress, [0.81, 0.91], [14, 0]);

  // Mobile 3D scroll reveal
  const mobilePortraitRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: mobileP } = useScroll({
    target: mobilePortraitRef,
    offset: ['start 88%', 'center 46%'],
  });
  const mRotateX = useTransform(mobileP, [0, 0.85], [16, 0]);
  const mLiftY = useTransform(mobileP, [0, 0.85], [40, 0]);
  const mOpacity = useTransform(mobileP, [0, 0.72], [0.25, 1]);
  const mScale = useTransform(mobileP, [0, 0.85], [0.92, 1]);
  const mGhostX = useTransform(mobileP, [0, 1], ['-10%', '4%']);
  const mGhostY = useTransform(mobileP, [0, 1], [26, -22]);

  const mobileMetaRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: mMetaScaleX } = useScroll({
    target: mobileMetaRef,
    offset: ['start 90%', 'center 62%'],
  });

  if (shouldReduce) {
    return (
      <section className="w-full py-24 md:py-32">
        <div className="max-w-[1280px] mx-auto px-6 md:px-12">
          <div className="flex items-baseline justify-between pb-6 border-b border-white/14 mb-12">
            <h2 className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.35rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[#f4f4f2]">
              About Me
            </h2>
            <span className="font-mono text-[0.78125rem] text-[var(--color-dark-muted)] tabular-nums">
              01
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
            <div className="lg:col-span-5 flex justify-center">
              <img
                src={cutoutImg}
                alt={`Cutout portrait of ${PROFILE.name}`}
                decoding="async"
                className="w-full max-w-[400px] h-auto object-contain select-none"
              />
            </div>
            <div className="lg:col-span-7 space-y-6 max-w-[58ch]">
              <p className="text-[1.25rem] md:text-[1.5rem] leading-[1.42] font-medium text-[#f4f4f2]">
                {LEAD_TEXT}
              </p>
              <p className="text-[1rem] md:text-[1.0625rem] leading-[1.72] text-[var(--color-dark-soft)]">
                {PARA_2}
              </p>
              <p className="text-[1rem] md:text-[1.0625rem] leading-[1.72] text-[var(--color-dark-soft)]">
                {PARA_3}
              </p>
              <div className="pt-6 border-t border-white/12 grid grid-cols-1 sm:grid-cols-2 gap-6 font-mono text-[0.8125rem]">
                <div>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-dark-muted)] mb-1">
                    Based in
                  </span>
                  <span className="text-[#f4f4f2] font-medium">{PROFILE.location}</span>
                </div>
                <div>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-dark-muted)] mb-1">
                    Focus
                  </span>
                  <span className="text-[#f4f4f2] font-medium">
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
      {/* Desktop pinned 3D perspective stage */}
      <div
        ref={stageRef}
        onPointerMove={handleStagePointer}
        onPointerLeave={handleStageLeave}
        className="hidden lg:block relative w-full h-[270svh]"
      >
        <div
          style={{ perspective: '1250px' }}
          className="sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col justify-between pt-20 pb-8"
        >
          {/* Deep Z-plane background typography */}
          <motion.div
            aria-hidden="true"
            style={{ y: ghostY }}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center overflow-hidden select-none z-0 will-change-transform"
          >
            <motion.span
              style={{ x: ghostTopX, opacity: ghostOpacity }}
              className="font-display font-bold uppercase text-[clamp(8.5rem,17vw,17rem)] leading-[0.82] tracking-[-0.06em] text-white whitespace-nowrap will-change-transform"
            >
              About
            </motion.span>
            <motion.span
              style={{ x: ghostBottomX, opacity: ghostOpacity }}
              className="font-display font-bold uppercase text-[clamp(8.5rem,17vw,17rem)] leading-[0.82] tracking-[-0.06em] text-white whitespace-nowrap will-change-transform"
            >
              Pranav
            </motion.span>
          </motion.div>

          {/* Minimal section header rail */}
          <div className="relative z-20 max-w-[1280px] w-full mx-auto px-12 pt-2">
            <div className="flex items-baseline justify-between gap-4 pb-4 overflow-hidden">
              <motion.h2
                style={{ y: headerY, opacity: headerOpacity }}
                className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.1rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[#f4f4f2] will-change-transform"
              >
                About Me
              </motion.h2>
              <motion.span
                style={{ opacity: headerOpacity }}
                className="font-mono text-[0.78125rem] text-[var(--color-dark-muted)] tabular-nums shrink-0"
              >
                01
              </motion.span>
            </div>
            <div className="relative h-px w-full bg-white/10 overflow-hidden">
              <motion.div
                style={{ scaleX: ruleScaleX }}
                className="absolute inset-0 origin-left bg-white/20 will-change-transform"
              />
              <motion.div
                style={{ scaleX: stageBarScaleX }}
                className="absolute inset-0 origin-left bg-[var(--color-signal)] will-change-transform"
              />
            </div>
          </div>

          {/* 3D cutout stage */}
          <div className="relative flex-1 w-full max-w-[1280px] mx-auto px-12 flex items-center">
            <motion.div
              style={{
                x: portraitX,
                scale: portraitScale,
                rotateY: portraitTurnY,
                transformStyle: 'preserve-3d',
              }}
              className="pointer-events-none absolute left-1/2 bottom-0 -translate-x-1/2 z-20 flex flex-col items-center justify-end h-full will-change-transform"
            >
              <motion.div
                style={{
                  rotateY: tiltRY,
                  rotateX: tiltRX,
                  transformStyle: 'preserve-3d',
                }}
                className="relative flex items-end justify-center w-[clamp(300px,31vw,460px)] h-[min(76svh,650px)]"
              >
                {/* Mid-depth architectural 3D backplane frame (clean, no sci-fi clutter) */}
                <motion.div
                  aria-hidden="true"
                  style={{
                    rotateY: frameRotateY,
                    rotateX: frameRotateX,
                    y: frameY,
                    scale: frameScale,
                    opacity: frameOpacity,
                    transform: 'translateZ(-48px)',
                  }}
                  className="absolute inset-x-[12%] top-[10%] bottom-[4%] rounded-md border border-white/12 bg-[radial-gradient(circle_at_50%_28%,rgba(255,255,255,0.06)_0%,rgba(255,255,255,0.015)_48%,transparent_80%)]"
                />

                {/* Foreground transparent cutout portrait hinging flat in 3D space */}
                <motion.div
                  style={{
                    rotateX: portraitRotateX,
                    y: portraitLiftY,
                    opacity: portraitOpacity,
                    scale: portraitInnerScale,
                    transformOrigin: '50% 100%',
                    transform: 'translateZ(28px)',
                  }}
                  className="relative w-full h-full flex items-end justify-center will-change-transform"
                >
                  <img
                    src={cutoutImg}
                    alt={`Cutout portrait of ${PROFILE.name}`}
                    decoding="async"
                    className="w-full h-full object-contain object-bottom select-none"
                  />
                </motion.div>
              </motion.div>
            </motion.div>

            {/* Right-column editorial details illuminating word-by-word with scroll */}
            <motion.div
              style={{ opacity: detailsFade, y: detailsY }}
              className="relative z-10 ml-auto w-full lg:w-[56%] xl:w-[55%] space-y-5 xl:space-y-6 py-4 will-change-transform"
            >
              <ScrollParagraph
                text={LEAD_TEXT}
                progress={progress}
                range={[0.41, 0.56]}
                className="text-[clamp(1.2rem,1.05rem+0.7vw,1.52rem)] leading-[1.38] font-medium tracking-[-0.018em] text-[#f4f4f2]"
              />

              <ScrollParagraph
                text={PARA_2}
                progress={progress}
                range={[0.54, 0.69]}
                className="text-[0.96875rem] xl:text-[1.03125rem] leading-[1.68] text-[var(--color-dark-soft)]"
              />

              <ScrollParagraph
                text={PARA_3}
                progress={progress}
                range={[0.67, 0.82]}
                className="text-[0.96875rem] xl:text-[1.03125rem] leading-[1.68] text-[var(--color-dark-soft)]"
              />

              <div className="relative pt-5 grid grid-cols-2 gap-6 font-mono text-[0.8125rem]">
                <motion.div
                  aria-hidden="true"
                  style={{ scaleX: footerRuleScaleX }}
                  className="absolute top-0 left-0 right-0 h-px bg-white/14 origin-left will-change-transform"
                />
                <motion.div style={{ opacity: metaOpacity, y: metaY }}>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.06em] text-[var(--color-dark-muted)] mb-1">
                    Based in
                  </span>
                  <span className="text-[#f4f4f2] font-medium">{PROFILE.location}</span>
                </motion.div>
                <motion.div style={{ opacity: metaOpacity, y: metaY }}>
                  <span className="block text-[0.6875rem] uppercase tracking-[0.06em] text-[var(--color-dark-muted)] mb-1">
                    Focus
                  </span>
                  <span className="text-[#f4f4f2] font-medium">
                    MERN Stack, AI Tools &amp; 3D Web
                  </span>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet (< lg): Clean 3D scroll reveal + word-by-word story */}
      <div className="lg:hidden relative w-full py-20 overflow-x-clip">
        <div className="max-w-[1280px] mx-auto px-6">
          <SectionHeader title="About Me" index="01" tone="dark" className="mb-10" />

          <div
            ref={mobilePortraitRef}
            style={{ perspective: '1000px' }}
            className="relative w-full min-h-[60svh] flex items-end justify-center overflow-hidden mb-12"
          >
            <motion.span
              aria-hidden="true"
              style={{ x: mGhostX, y: mGhostY }}
              className="pointer-events-none absolute top-[18%] left-0 right-0 text-center font-display font-bold uppercase text-[clamp(3.8rem,19vw,7rem)] leading-none tracking-[-0.06em] text-white/[0.06] whitespace-nowrap select-none"
            >
              Pranav
            </motion.span>

            <div className="relative w-full max-w-[340px] aspect-[4/5] flex items-end justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-x-[10%] top-[10%] bottom-[2%] rounded-md border border-white/12 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.06)_0%,transparent_72%)]"
              />
              <motion.div
                style={{
                  rotateX: mRotateX,
                  y: mLiftY,
                  opacity: mOpacity,
                  scale: mScale,
                  transformOrigin: '50% 100%',
                }}
                className="relative w-full h-full flex items-end justify-center will-change-transform"
              >
                <img
                  src={cutoutImg}
                  alt={`Cutout portrait of ${PROFILE.name}`}
                  decoding="async"
                  className="w-full h-full object-contain object-bottom select-none"
                />
              </motion.div>
            </div>
          </div>

          <div className="space-y-6 max-w-[58ch]">
            <MobileScrollBlock
              text={LEAD_TEXT}
              className="text-[1.2rem] sm:text-[1.35rem] leading-[1.42] font-medium tracking-[-0.016em] text-[#f4f4f2]"
            />
            <MobileScrollBlock
              text={PARA_2}
              className="text-[0.98rem] leading-[1.72] text-[var(--color-dark-soft)]"
            />
            <MobileScrollBlock
              text={PARA_3}
              className="text-[0.98rem] leading-[1.72] text-[var(--color-dark-soft)]"
            />

            <div ref={mobileMetaRef} className="relative pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 font-mono text-[0.8125rem]">
              <motion.div
                aria-hidden="true"
                style={{ scaleX: mMetaScaleX }}
                className="absolute top-0 left-0 right-0 h-px bg-white/14 origin-left"
              />
              <TextReveal delay={0.04}>
                <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-dark-muted)] mb-1">
                  Based in
                </span>
                <span className="text-[#f4f4f2] font-medium">{PROFILE.location}</span>
              </TextReveal>
              <TextReveal delay={0.1}>
                <span className="block text-[0.6875rem] uppercase tracking-[0.05em] text-[var(--color-dark-muted)] mb-1">
                  Focus
                </span>
                <span className="text-[#f4f4f2] font-medium">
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
