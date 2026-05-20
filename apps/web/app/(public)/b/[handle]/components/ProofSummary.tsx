import type { PublicBuilder } from "./publicTypes";

interface ProofSummaryProps {
  builder: PublicBuilder;
  highlights: Array<{ value: string; label: string; detail: string }>;
  contactLink: { href: string; label: string } | null;
}

export function ProofSummary({
  builder,
  highlights,
  contactLink,
}: ProofSummaryProps) {
  if (highlights.length === 0) {
    return null;
  }

  return (
    <section className="rounded-3xl border border-glass-border bg-surface-elevated p-5 shadow-inner sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:items-start">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
            What this shows
          </p>
          <h2 className="mt-2 text-[24px] font-semibold leading-tight text-foreground sm:text-[28px]">
            A compact project page for {builder.name}.
          </h2>
          <p className="mt-3 max-w-[560px] text-[14px] leading-6 text-foreground-secondary">
            The page is organized around inspectable work, dated progress,
            source signals, and third-party validation, so reviewers can scan
            project evidence before asking for a resume.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a
              href="#projects"
              className="inline-flex h-10 items-center rounded-full bg-foreground px-5 text-[13px] font-semibold text-background transition-colors hover:bg-foreground/90"
            >
              Inspect work
            </a>
            {contactLink ? (
              <a
                href={contactLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center rounded-full border border-glass-border bg-background px-5 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                {contactLink.label}
              </a>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {highlights.map((highlight) => (
            <div
              key={`${highlight.label}-${highlight.value}`}
              className="rounded-card border border-glass-border bg-background p-4"
            >
              <p className="text-[28px] font-semibold leading-none text-foreground">
                {highlight.value}
              </p>
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                {highlight.label}
              </p>
              <p className="mt-2 text-[12px] leading-5 text-foreground-secondary">
                {highlight.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
