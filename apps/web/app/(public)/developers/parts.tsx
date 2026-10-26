import type { ReactNode } from "react";

import { Surface } from "@/components/ui/Surface";

/** Shared building blocks for the /developers documentation sections. */

export const inlineLink =
  "text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground";

export function CodeBlock({
  children,
  label,
}: {
  children: string;
  label?: string;
}) {
  return (
    <Surface
      as="pre"
      variant="panel"
      radius="lg"
      padding="lg"
      tabIndex={0}
      aria-label={label}
      className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-[12.5px] leading-[1.65] text-foreground-secondary"
    >
      <code>{children}</code>
    </Surface>
  );
}

export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="font-mono text-[0.92em] text-foreground">{children}</code>
  );
}

export function DocSection({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-border">
      <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-5 max-w-[28ch] text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export const prose =
  "max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary";
