import portraitImg from '../media/pranav-portrait.jpg';
import { PROFILE } from '../data/portfolio';

export function About() {
  return (
    <section className="w-full py-20 md:py-28">
      <div className="max-w-[1280px] mx-auto px-6 md:px-12">
        <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-black/14 mb-12 md:mb-14">
          <h2 className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.35rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[var(--color-ink)]">
            About Me
          </h2>
          <span className="font-mono text-[0.78125rem] text-[var(--color-ink-muted)] tabular-nums">
            01
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-5">
            <figure className="m-0">
              <div className="w-full max-w-[430px] aspect-[4/5] overflow-hidden rounded-md bg-[var(--color-stone)] border border-black/10">
                <img
                  src={portraitImg}
                  alt={`Illustrated portrait of ${PROFILE.name}`}
                  width={430}
                  height={538}
                  loading="lazy"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </figure>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between space-y-6 max-w-[58ch]">
            <p className="text-[1.25rem] md:text-[1.55rem] leading-[1.42] font-medium tracking-[-0.018em] text-[var(--color-ink)]">
              {PROFILE.summary}
            </p>

            <p className="text-[1rem] md:text-[1.0625rem] leading-[1.72] text-[var(--color-ink-soft)]">
              I completed my Diploma in Computer Engineering at MGM Polytechnic College, followed
              by hands-on internships at White Track Technologies and Luminar Technolab. Those
              experiences gave me practical footing across responsive frontend interfaces, REST API
              development, and MongoDB data modeling.
            </p>

            <p className="text-[1rem] md:text-[1.0625rem] leading-[1.72] text-[var(--color-ink-soft)]">
              I like turning useful ideas into working products—spanning full-stack web apps,
              practical AI tools, and interactive 3D experiences. Recently that has meant building
              StudyAI, a local-embedding RAG document assistant with Python and ChromaDB, and
              Three.js portfolios exploring physics and virtual desktop interfaces.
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
