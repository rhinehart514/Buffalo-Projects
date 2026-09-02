import Link from "next/link";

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
    <article
      data-slot="public-legal-page"
      className="bp-system mx-auto min-h-[calc(100dvh-3.5rem)] w-full max-w-[900px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16"
    >
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <Link
          href="/"
          className="focus-blue text-[12px] font-medium text-[var(--bp-text-muted)] underline decoration-[var(--bp-border)] underline-offset-4 hover:text-[var(--bp-text)]"
        >
          Buffalo Projects
        </Link>
        <h1 className="mt-5 max-w-[12ch] [font-family:var(--bp-type-display)] text-[44px] font-semibold leading-[0.96] tracking-[-0.035em] text-[var(--bp-text)] sm:text-[60px]">
          {title}
        </h1>
        <p className="mt-5 text-[13px] text-[var(--bp-text-muted)]">
          Last updated <time dateTime={updatedAt}>{updatedLabel}</time>
        </p>
      </header>

      <div className="mt-10 border-t border-[var(--bp-border)] sm:mt-14">
        {sections.map((section) => (
          <section
            key={section.heading}
            className="grid gap-3 border-b border-[var(--bp-border)] py-7 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-10 sm:py-9"
          >
            <h2 className="text-[17px] font-semibold leading-[1.3] text-[var(--bp-text)]">
              {section.heading}
            </h2>
            <p className="max-w-[var(--bp-measure-reading)] text-[14px] leading-7 text-[var(--bp-text-muted)]">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </article>
  );
}
