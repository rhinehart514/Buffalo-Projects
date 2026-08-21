type LegalSection = {
  heading: string;
  body: string;
};

export function PublicLegalPage({
  title,
  updatedAt,
  updatedLabel,
  sections,
}: {
  title: string;
  updatedAt: string;
  updatedLabel: string;
  sections: readonly LegalSection[];
}) {
  return (
    <article className="bp-system mx-auto min-h-[calc(100dvh-3.5rem)] w-full max-w-[860px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--bp-text-faint)]">
          Legal / Buffalo Projects
        </p>
        <h1 className="mt-5 text-[44px] font-semibold leading-[0.96] tracking-[-0.05em] text-[var(--bp-text)] sm:text-[60px]">
          {title}
        </h1>
        <p className="mt-5 text-[13px] text-[var(--bp-text-muted)]">
          Last updated <time dateTime={updatedAt}>{updatedLabel}</time>
        </p>
      </header>

      <div className="mt-10 border-t border-[var(--bp-border)]">
        {sections.map((section) => (
          <section
            key={section.heading}
            className="grid gap-3 border-b border-[var(--bp-border)] py-7 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-8"
          >
            <h2 className="text-[17px] font-semibold leading-[1.3] text-[var(--bp-text)]">
              {section.heading}
            </h2>
            <p className="text-[14px] leading-7 text-[var(--bp-text-muted)]">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </article>
  );
}
