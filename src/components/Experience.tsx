import { EXPERIENCE } from '../data/portfolio';

export function Experience() {
  return (
    <section className="w-full py-20 md:py-28">
      <div className="max-w-[1280px] mx-auto px-6 md:px-12">
        <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-black/14">
          <h2 className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.35rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[var(--color-ink)]">
            Experience
          </h2>
          <span className="font-mono text-[0.78125rem] text-[var(--color-ink-muted)] tabular-nums">
            03
          </span>
        </div>

        <div className="divide-y divide-black/12">
          {EXPERIENCE.map((item) => (
            <article
              key={item.id}
              className="py-12 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start"
            >
              <div className="lg:col-span-4">
                <p className="font-mono text-[0.8125rem] text-[var(--color-ink-muted)] tabular-nums">
                  {item.period}
                </p>
                <p className="mt-2.5 text-[1.0625rem] font-semibold text-[var(--color-ink)]">
                  {item.company}
                </p>
                <p className="text-[0.875rem] text-[var(--color-ink-muted)]">{item.location}</p>
              </div>

              <div className="lg:col-span-8 lg:border-l lg:border-black/10 lg:pl-12">
                <h3 className="font-display text-[1.5rem] md:text-[1.9375rem] font-bold tracking-[-0.028em] leading-[1.14] text-[var(--color-ink)]">
                  {item.role}
                </h3>
                <ul className="mt-5 space-y-3 max-w-[60ch]">
                  {item.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-baseline gap-3.5 text-[1rem] leading-[1.64] text-[var(--color-ink-soft)]"
                    >
                      <span aria-hidden="true" className="text-[var(--color-ink-muted)] font-mono">
                        —
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
