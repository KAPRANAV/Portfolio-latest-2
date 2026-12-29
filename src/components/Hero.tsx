import { ArrowDown, ArrowUpRight, DownloadSimple } from '@phosphor-icons/react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { PROFILE } from '../data/portfolio';
import { EASE_OUT_EXPO, Magnetic, RuleDraw } from './MotionPrimitives';

interface HeroProps {
  onNavigate: (id: string) => void;
  ready?: boolean;
}

const NAME_PARTS = PROFILE.name.split(' ');

export function Hero({ onNavigate, ready = true }: HeroProps) {
  const shouldReduce = useReducedMotion();
  const { scrollY } = useScroll();

  // Global scrollY parallax works accurately inside the sticky stacking sheet
  const ghostX = useTransform(scrollY, [0, 900], ['0%', '-4%']);
  const ghostY = useTransform(scrollY, [0, 900], ['0px', '72px']);
  const beamOpacity = useTransform(scrollY, [0, 700], [1, 0.25]);
  const beamY = useTransform(scrollY, [0, 900], [0, 70]);
  const titleY = useTransform(scrollY, [0, 800], [0, -48]);
  const titleOpacity = useTransform(scrollY, [0, 720], [1, 0.35]);
  const metaY = useTransform(scrollY, [0, 600], [0, -24]);
  const footerY = useTransform(scrollY, [0, 500], [0, 32]);
  const footerOpacity = useTransform(scrollY, [0, 480], [1, 0]);

  return (
    <section className="hero-surface relative w-full min-h-[100svh] pt-28 pb-10 md:pt-32 md:pb-12 flex flex-col justify-between overflow-x-clip overflow-y-clip">
      {/* Crisp subtle silver light streak & ghost typography directly behind the crystal navbar */}
      <motion.div
        aria-hidden="true"
        style={shouldReduce ? undefined : { opacity: beamOpacity, y: beamY }}
        className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[980px] h-[340px] -rotate-3 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.2)_0%,rgba(255,255,255,0.06)_40%,rgba(255,255,255,0)_72%)] hero-beam will-change-transform"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 flex justify-center overflow-hidden select-none"
      >
        <motion.span
          style={shouldReduce ? undefined : { x: ghostX, y: ghostY }}
          className="font-display font-bold uppercase text-[clamp(2.85rem,12.5vw,13.25rem)] leading-[0.78] tracking-[-0.035em] text-white/[0.085] whitespace-nowrap -translate-y-2 px-[0.14em] will-change-transform"
        >
          Portfolio
        </motion.span>
      </div>

      {/* Subtle architectural crosshair accents */}
      {!shouldReduce && (
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute right-12 top-36 font-mono text-[0.7rem] text-white/20 select-none"
        >
          <motion.span
            initial={{ opacity: 0 }}
            animate={ready ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.9, delay: 0.55 }}
            className="block"
          >
            +
          </motion.span>
        </div>
      )}

      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 md:px-12 my-auto">
        <motion.div
          style={shouldReduce ? undefined : { y: metaY }}
          className="relative mb-6 md:mb-8 pb-4 will-change-transform"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 font-mono text-[0.78125rem] md:text-[0.8125rem] text-[#b4b4ae]">
            <motion.span
              initial={shouldReduce ? false : { opacity: 0, y: 12 }}
              animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              transition={{ duration: 0.7, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="inline-flex items-center gap-2.5"
            >
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)] hero-pulse-dot"
              />
              {PROFILE.role}
            </motion.span>
            <motion.span
              initial={shouldReduce ? false : { opacity: 0, y: 12 }}
              animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              transition={{ duration: 0.7, delay: 0.22, ease: EASE_OUT_EXPO }}
            >
              {PROFILE.location}
            </motion.span>
          </div>
          <RuleDraw
            immediate
            ready={ready}
            delay={0.2}
            className="absolute bottom-0 left-0 right-0 bg-white/15"
          />
        </motion.div>

        <motion.h1
          style={shouldReduce ? undefined : { y: titleY, opacity: titleOpacity }}
          className="font-display font-bold text-[clamp(3.35rem,1.25rem+9.8vw,9.25rem)] leading-[0.89] tracking-[-0.048em] text-[#ffffff] uppercase will-change-transform"
        >
          <span className="flex flex-wrap items-baseline gap-x-[0.22em]">
            {NAME_PARTS.map((part, idx) => (
              <span key={`${part}-${idx}`} className="inline-block overflow-hidden pb-[0.06em]">
                <motion.span
                  initial={shouldReduce ? false : { y: '112%', opacity: 0, rotate: 1.5 }}
                  animate={ready ? { y: '0%', opacity: 1, rotate: 0 } : { y: '112%', opacity: 0, rotate: 1.5 }}
                  transition={{
                    duration: 0.85,
                    delay: 0.18 + idx * 0.085,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="inline-block will-change-transform"
                >
                  {part}
                </motion.span>
              </span>
            ))}
          </span>
        </motion.h1>

        <motion.div
          initial={shouldReduce ? false : { opacity: 0, y: 20 }}
          animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.72, delay: 0.42, ease: EASE_OUT_EXPO }}
          className="mt-8 md:mt-10 flex flex-wrap items-center gap-4"
        >
          <Magnetic strength={0.22}>
            <a
              href={PROFILE.resumeUrl}
              download="K-A-Pranav-Resume.pdf"
              className="group btn-sweep relative inline-flex items-center justify-center gap-2.5 min-h-[46px] px-6 py-2.5 text-[0.875rem] font-semibold tracking-[-0.01em] text-[#0e0e0e] bg-[#ffffff] rounded-sm overflow-hidden hover:text-white transition-colors duration-200"
            >
              <span
                aria-hidden="true"
                className="btn-sweep-bg absolute inset-0 bg-[var(--color-signal)]"
              />
              <DownloadSimple
                size={16}
                weight="bold"
                className="relative z-10 transition-transform duration-200 group-hover:translate-y-0.5"
              />
              <span className="relative z-10">Download Resume</span>
            </a>
          </Magnetic>
        </motion.div>
      </div>

      <motion.div
        style={shouldReduce ? undefined : { y: footerY, opacity: footerOpacity }}
        className="relative z-10 max-w-[1280px] w-full mx-auto px-6 md:px-12 pt-7 will-change-transform"
      >
        <RuleDraw
          immediate
          ready={ready}
          delay={0.44}
          className="absolute top-0 left-6 right-6 md:left-12 md:right-12 bg-white/15 w-auto"
        />
        <motion.div
          initial={shouldReduce ? false : { opacity: 0, y: 14 }}
          animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.7, delay: 0.5, ease: EASE_OUT_EXPO }}
          className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4"
        >
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2 text-[0.875rem]">
            <a
              href={PROFILE.github}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 font-medium text-white hover:text-[var(--color-signal)] transition-colors"
            >
              <span className="link-underline">GitHub</span>
              <ArrowUpRight
                size={14}
                className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
            <a
              href={PROFILE.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 font-medium text-white hover:text-[var(--color-signal)] transition-colors"
            >
              <span className="link-underline">LinkedIn</span>
              <ArrowUpRight
                size={14}
                className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
            <a
              href={`mailto:${PROFILE.email}`}
              className="link-underline font-mono text-[0.8125rem] text-[#b4b4ae] hover:text-white transition-colors"
            >
              {PROFILE.email}
            </a>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="group inline-flex items-center gap-2 font-mono text-[0.8125rem] text-white hover:text-[var(--color-signal)] transition-colors cursor-pointer"
          >
            <span>Scroll</span>
            <span className={!shouldReduce ? 'hero-scroll-bob inline-flex' : 'inline-flex'}>
              <ArrowDown size={14} />
            </span>
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
}
