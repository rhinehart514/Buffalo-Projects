import type { PublicBuilder } from "./publicTypes";

import { Button, Card, CardMeta, Surface } from "@/components/ui-next";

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
    <Surface
      as="section"
      variant="raised"
      radius="lg"
      padding="lg"
      className="sm:p-6"
    >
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
            <Button asChild size="lg">
              <a href="#projects">Inspect work</a>
            </Button>
            {contactLink ? (
              <Button asChild variant="secondary" size="lg">
                <a
                  href={contactLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {contactLink.label}
                </a>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {highlights.map((highlight) => (
            <Card
              key={`${highlight.label}-${highlight.value}`}
              variant="panel"
              padding="sm"
            >
              <p className="text-[28px] font-semibold leading-none text-foreground">
                {highlight.value}
              </p>
              <CardMeta className="mt-2 text-foreground-tertiary">
                {highlight.label}
              </CardMeta>
              <p className="mt-2 text-[12px] leading-5 text-foreground-secondary">
                {highlight.detail}
              </p>
            </Card>
          ))}
        </div>
      </div>
    </Surface>
  );
}
