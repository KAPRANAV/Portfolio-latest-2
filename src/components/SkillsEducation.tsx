import { CERTIFICATIONS, EDUCATION, SKILLS } from '../data/portfolio';

export function SkillsEducation() {
  return (
    <section className="w-full py-20 md:py-28">
      <div className="max-w-[1280px] mx-auto px-6 md:px-12">
        <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-black/14 mb-12 md:mb-14">
          <h2 className="font-display text-[clamp(2rem,1.4rem+2.2vw,3.35rem)] font-bold tracking-[-0.038em] leading-[1.02] text-[var(--color-ink)]">
            Skills &amp; Education
          </h2>
          <span className="font-mono text-[0.78125rem] text-[var(--color-ink-muted)] tabular-nums">
            04
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-0 items-start">
          <div className="lg:col-span-7 lg:pr-14 lg:border-r lg:border-black/12">
            <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)] mb-5">
              Technical Skills
            </h3>

            <dl className="divide-y divide-black/12">
              {SKILLS.map((group) => (
                <div
                  key={group.area}
                  className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-6 items-baseline"
                >
                  <dt className="sm:col-span-4 font-mono text-[0.8125rem] text-[var(--color-ink-muted)]">
                    {group.area}
                  </dt>
                  <dd className="sm:col-span-8 text-[1rem] leading-[1.6] text-[var(--color-ink)] font-medium">
                    {group.items.join(', ')}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-5 lg:pl-14">
            <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)] mb-5">
              Education
            </h3>

            <div className="pb-8 border-b border-black/12">
              <p className="font-mono text-[0.8125rem] text-[var(--color-ink-muted)] tabular-nums">
                {EDUCATION.period} · CGPA {EDUCATION.cgpa}
              </p>
              <p className="mt-2 font-display text-[1.4375rem] font-bold tracking-[-0.022em] text-[var(--color-ink)] leading-snug">
                {EDUCATION.degree}
              </p>
              <p className="mt-1.5 text-[0.9375rem] text-[var(--color-ink-soft)]">
                {EDUCATION.school}, {EDUCATION.location}
              </p>
            </div>

            <div className="pt-8">
              <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.05em] text-[var(--color-ink-muted)] mb-5">
                Certifications
              </h3>
              <ul className="space-y-4">
                {CERTIFICATIONS.map((cert) => (
                  <li key={cert.title}>
                    <p className="text-[1rem] font-semibold text-[var(--color-ink)] leading-snug">
                      {cert.title}
                    </p>
                    <p className="text-[0.875rem] text-[var(--color-ink-muted)]">{cert.issuer}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
