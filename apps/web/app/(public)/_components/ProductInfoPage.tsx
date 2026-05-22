import Link from "next/link";
import type { ReactNode } from "react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";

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
            <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-normal text-foreground sm:text-[52px]">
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
            <Card variant="panel" radius="xl" padding="lg">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-foreground" />
                  <CardMeta>What&rsquo;s in your work</CardMeta>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-3 text-[14px] text-foreground">
                  {[
                    "Identity, one-liner, and the work track",
                    "Featured project with stats and a live demo",
                    "Vouches from people who saw the work happen",
                    "GitHub activity heatmap and language mix",
                    "Other shipped projects with stage and evidence",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="mt-1.5 size-1 shrink-0 rounded-full bg-foreground-tertiary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <div className="mt-6 border-t border-border pt-4">
                <Badge variant="secondary" appearance="light" size="sm">
                  Live example on the homepage
                </Badge>
              </div>
            </Card>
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
            <Card
              key={block.title}
              variant="panel"
              radius="lg"
              padding="xl"
              className={
                isProgram ? "grid gap-4 sm:grid-cols-[128px_1fr]" : undefined
              }
            >
              <CardMeta>{block.label}</CardMeta>
              <div>
                <CardTitle>{block.title}</CardTitle>
                <CardDescription className="mt-2">{block.body}</CardDescription>
              </div>
            </Card>
          ))}
        </section>

        {children}
      </div>
    </div>
  );
}
