import { ArrowUpRight } from '@phosphor-icons/react';
import { PROJECTS } from '../data/portfolio';

export function Projects() {
  return (
    <section className="w-full py-20 md:py-28">
      <div className="max-w-[1280px] mx-auto px-6 md:px-12">
        <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-white/14">
          <h2 className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.35rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[#f4f4f2]">
            Selected Work
          </h2>
          <span className="font-mono text-[0.78125rem] text-[var(--color-dark-muted)] tabular-nums">
            02
          </span>
        </div>

        <div className="divide-y divide-white/14">
          {PROJECTS.map((project) => (
            <article
              key={project.id}
              className="py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
            >
              <div className="lg:col-span-5">
                <div className="flex items-baseline gap-4 mb-3">
                  <span className="font-display text-[2.25rem] md:text-[2.75rem] font-bold leading-none tracking-[-0.04em] text-white/18 tabular-nums">
                    {project.index}
                  </span>
                  <span className="font-mono text-[0.75rem] text-[var(--color-dark-muted)]">
                    {project.subtitle}
                  </span>
                </div>

                <h3 className="font-display text-[clamp(2rem,1.5rem+1.8vw,3rem)] font-bold tracking-[-0.032em] leading-[1.04] text-[#ffffff]">
                  {project.title}
                </h3>

                <dl className="mt-6 grid grid-cols-3 gap-4 pt-5 border-t border-white/12">
                  {project.specs.map((spec) => (
                    <div key={spec.label}>
                      <dt className="font-mono text-[0.6875rem] text-[var(--color-dark-muted)] mb-1">
                        {spec.label}
                      </dt>
                      <dd className="text-[0.875rem] font-medium text-[#f4f4f2] leading-snug">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View ${project.title} source code on GitHub`}
                    className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-[#ffffff] border-b border-white/35 hover:border-[var(--color-signal)] hover:text-[var(--color-signal)] pb-1 transition-colors"
                  >
                    View on GitHub
                    <ArrowUpRight size={15} />
                  </a>

                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${project.title} live project`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-1.5 text-[0.8125rem] font-semibold text-[#0e0e0e] bg-[#ffffff] rounded-sm hover:bg-[var(--color-signal)] hover:text-white transition-colors duration-150"
                    >
                      Live Project
                      <ArrowUpRight size={14} weight="bold" />
                    </a>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 lg:border-l lg:border-white/10 lg:pl-12">
                <ul className="space-y-3.5">
                  {project.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-baseline gap-4 text-[0.96875rem] md:text-[1.03125rem] leading-[1.62] text-[var(--color-dark-soft)]"
                    >
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[var(--color-signal)] shrink-0 translate-y-[-2px]"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-7 pt-5 border-t border-white/10 font-mono text-[0.78125rem] text-[var(--color-dark-muted)]">
                  {project.stack.join(' / ')}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
