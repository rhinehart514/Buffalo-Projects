import Link from "next/link";
import type { ReactNode } from "react";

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
    <div className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[720px] -translate-x-1/2 rounded-full opacity-40"
        style={{
          background:
            "radial-gradient(ellipse at center, hsl(var(--glow-accent)) 0%, transparent 68%)",
        }}
      />

      <div className="relative mx-auto max-w-[1120px] px-5 pb-24 pt-24 sm:px-8 md:pt-32">
        <section
          className={
            isExample
              ? "grid gap-10 lg:grid-cols-[minmax(0,650px)_minmax(300px,1fr)] lg:items-end"
              : "max-w-[760px]"
          }
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
              {eyebrow}
            </p>
            <h1 className="mt-4 text-[42px] font-bold leading-[1.05] text-foreground sm:text-[56px]">
              {title}
            </h1>
            <p className="mt-5 max-w-[640px] text-base leading-7 text-foreground-secondary">
              {body}
            </p>
            {(primaryCta || secondaryCta) && (
              <div className="mt-8 flex flex-wrap gap-3">
                {primaryCta && (
                  <Link
                    href={primaryCta.href}
                    className="inline-flex h-10 items-center rounded-button bg-foreground px-5 text-[13px] font-semibold text-background transition-colors hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    {primaryCta.label}
                  </Link>
                )}
                {secondaryCta && (
                  <Link
                    href={secondaryCta.href}
                    className="inline-flex h-10 items-center rounded-button px-5 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    {secondaryCta.label}
                  </Link>
                )}
              </div>
            )}
          </div>

          {isExample && (
            <div className="rounded-card border border-glass-border bg-glass-fill p-4 shadow-xl backdrop-blur-surface">
              <div className="rounded-dialog border border-glass-border bg-background p-4">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-foreground-secondary">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  Live builder page
                </div>
                <div className="mt-5 flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-dialog border border-glass-border bg-glass-fill-elevated text-[18px] font-semibold text-foreground">
                    J
                  </div>
                  <div>
                    <p className="text-[22px] font-semibold leading-tight text-foreground">
                      jacob rhinehart
                    </p>
                    <p className="mt-1 text-[13px] leading-5 text-foreground-secondary">
                      Public work, recent progress, and project evidence in one
                      inspectable page.
                    </p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                  {["Work", "Updates", "Vouches"].map((label) => (
                    <div
                      key={label}
                      className="rounded-input border border-glass-border bg-glass-fill px-2 py-3"
                    >
                      <p className="text-[18px] font-semibold text-foreground">
                        -
                      </p>
                      <p className="mt-1 text-[10px] text-foreground-secondary">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        <section
          className={
            isProgram
              ? "mt-14 grid gap-3"
              : isExample
                ? "mt-14 grid gap-4 md:grid-cols-[1.15fr_1fr_1fr]"
                : "mt-14 grid gap-4 md:grid-cols-3"
          }
        >
          {blocks.map((block) => (
            <div
              key={block.title}
              className={
                isProgram
                  ? "grid gap-4 rounded-card border border-glass-border bg-glass-fill p-5 backdrop-blur-surface sm:grid-cols-[128px_1fr]"
                  : "rounded-card border border-glass-border bg-glass-fill p-5 backdrop-blur-surface"
              }
            >
              <p
                className={
                  isProgram
                    ? "text-[12px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary"
                    : "text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary"
                }
              >
                {block.label}
              </p>
              <div>
                <h2 className="text-[16px] font-semibold text-foreground">
                  {block.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                  {block.body}
                </p>
              </div>
            </div>
          ))}
        </section>

        {children}
      </div>
    </div>
  );
}
