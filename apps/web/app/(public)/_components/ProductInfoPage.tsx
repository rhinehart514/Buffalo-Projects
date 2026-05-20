import Link from "next/link";
import type { ReactNode } from "react";

import { Badge, Button, Surface } from "@/components/ui-next";

type InfoBlock = {
  label: string;
  title: string;
  body: string;
};

export function ProductInfoPage({
  eyebrow,
  title,
  body,
  primaryCta,
  secondaryCta,
  blocks,
  children,
  variant = "system",
}: {
  eyebrow: string;
  title: string;
  body: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  blocks: InfoBlock[];
  children?: ReactNode;
  variant?: "system" | "program" | "example";
}) {
  const isProgram = variant === "program";
  const isExample = variant === "example";

  return (
    <div className="relative min-h-screen bg-background">
      <div className="relative mx-auto max-w-[1180px] px-5 pb-24 pt-20 sm:px-8 md:pt-28">
        {/* Hero */}
        <section
          className={
            isExample
              ? "grid gap-10 lg:grid-cols-[minmax(0,640px)_minmax(300px,1fr)] lg:items-end"
              : "max-w-[760px]"
          }
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
              {eyebrow}
            </p>
            <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-[-0.02em] text-foreground sm:text-[52px]">
              {title}
            </h1>
            <p className="mt-5 max-w-[640px] text-[16px] leading-[1.55] text-foreground-secondary md:text-[17px]">
              {body}
            </p>
            {(primaryCta || secondaryCta) && (
              <div className="mt-8 flex flex-wrap gap-3">
                {primaryCta && (
                  <Button asChild size="lg">
                    <Link href={primaryCta.href}>{primaryCta.label}</Link>
                  </Button>
                )}
                {secondaryCta && (
                  <Button asChild size="lg" variant="secondary">
                    <Link href={secondaryCta.href}>{secondaryCta.label}</Link>
                  </Button>
                )}
              </div>
            )}
          </div>

          {isExample && (
            <Surface variant="glass" radius="xl" padding="lg">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
                  What&rsquo;s in your work
                </p>
              </div>
              <ul className="mt-5 space-y-3 text-[14px] text-foreground">
                {[
                  "Identity, one-liner, and the work track",
                  "Featured project with stats and a live demo",
                  "Vouches from people who saw the work happen",
                  "GitHub activity heatmap and language mix",
                  "Other shipped projects with stage and evidence",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-foreground-tertiary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-glass-border pt-4">
                <Badge variant="secondary" appearance="light" size="sm">
                  Live example on the homepage
                </Badge>
              </div>
            </Surface>
          )}
        </section>

        {/* Blocks */}
        <section
          className={
            isProgram
              ? "mt-14 grid gap-3"
              : isExample
                ? "mt-14 grid gap-4 md:grid-cols-3"
                : "mt-14 grid gap-4 md:grid-cols-3"
          }
        >
          {blocks.map((block) => (
            <Surface
              key={block.title}
              variant="panel"
              radius="lg"
              padding="xl"
              className={
                isProgram
                  ? "grid gap-4 sm:grid-cols-[128px_1fr]"
                  : undefined
              }
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
                {block.label}
              </p>
              <div>
                <h2 className="text-[16px] font-semibold text-foreground">
                  {block.title}
                </h2>
                <p className="mt-2 text-[13.5px] leading-6 text-foreground-secondary">
                  {block.body}
                </p>
              </div>
            </Surface>
          ))}
        </section>

        {children}
      </div>
    </div>
  );
}
