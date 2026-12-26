import { ArrowDown, ArrowUpRight, DownloadSimple } from '@phosphor-icons/react';
import { PROFILE } from '../data/portfolio';

interface HeroProps {
  onNavigate: (id: string) => void;
}

export function Hero({ onNavigate }: HeroProps) {
  return (
    <section className="hero-surface relative w-full min-h-[100svh] pt-28 pb-10 md:pt-32 md:pb-12 flex flex-col justify-between overflow-x-clip">
      {/* Crisp subtle silver light streak & ghost typography directly behind the crystal navbar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[880px] h-[260px] -rotate-3 rounded-full bg-gradient-to-r from-white/0 via-white/22 to-white/0 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 flex justify-center overflow-hidden select-none"
      >
        <span className="font-display font-bold uppercase text-[clamp(8rem,22vw,20rem)] leading-[0.72] tracking-[-0.06em] text-white/[0.085] whitespace-nowrap -translate-y-4">
          Portfolio
        </span>
      </div>

      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 md:px-12 my-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 font-mono text-[0.78125rem] md:text-[0.8125rem] text-[#b4b4ae] mb-6 md:mb-8 pb-4 border-b border-white/15">
          <span>{PROFILE.role}</span>
          <span>{PROFILE.location}</span>
        </div>

        <h1 className="font-display font-bold text-[clamp(3.35rem,1.25rem+9.8vw,9.25rem)] leading-[0.89] tracking-[-0.048em] text-[#ffffff] uppercase">
          {PROFILE.name}
        </h1>

        <div className="mt-8 md:mt-10 flex flex-wrap items-center gap-4">
          <a
            href={PROFILE.resumeUrl}
            download="K-A-Pranav-Resume.pdf"
            className="group inline-flex items-center justify-center gap-2.5 min-h-[46px] px-6 py-2.5 text-[0.875rem] font-semibold tracking-[-0.01em] text-[#0e0e0e] bg-[#ffffff] rounded-sm hover:bg-[var(--color-signal)] hover:text-white transition-colors duration-150"
          >
            <DownloadSimple
              size={16}
              weight="bold"
              className="transition-transform duration-150 group-hover:translate-y-0.5"
            />
            <span>Download Resume</span>
          </a>
        </div>
      </div>

      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 md:px-12 pt-7 border-t border-white/15 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2 text-[0.875rem]">
          <a
            href={PROFILE.github}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-white hover:text-[var(--color-signal)] transition-colors"
          >
            GitHub
            <ArrowUpRight size={14} />
          </a>
          <a
            href={PROFILE.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-white hover:text-[var(--color-signal)] transition-colors"
          >
            LinkedIn
            <ArrowUpRight size={14} />
          </a>
          <a
            href={`mailto:${PROFILE.email}`}
            className="font-mono text-[0.8125rem] text-[#b4b4ae] hover:text-white transition-colors"
          >
            {PROFILE.email}
          </a>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('about')}
          className="group inline-flex items-center gap-1.5 font-mono text-[0.8125rem] text-white hover:text-[var(--color-signal)] transition-colors cursor-pointer"
        >
          <span>Scroll</span>
          <ArrowDown
            size={14}
            className="transition-transform duration-150 group-hover:translate-y-0.5"
          />
        </button>
      </div>
    </section>
  );
}
