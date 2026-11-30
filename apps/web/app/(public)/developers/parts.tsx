import type { ReactNode } from "react";

import { Plate } from "@/components/ui/Plate";

/** Shared building blocks for the /developers documentation sections. */

export const inlineLink =
  "text-ink underline decoration-line underline-offset-4 transition-colors hover:decoration-ink";

export function CodeBlock({
  children,
  label,
}: {
  children: string;
  label?: string;
}) {
  return (
    <Plate
      as="pre"
      radius="lg"
      padding="lg"
      tabIndex={0}
      aria-label={label}
      className="overflow-x-auto whitespace-pre-wrap break-words font-sans text-meta leading-body text-ink-2"
    >
      <code>{children}</code>
    </Plate>
  );
}

export function Code({ children }: { children: ReactNode }) {
  return <code className="font-sans text-[0.92em] text-ink">{children}</code>;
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
    <section id={id} className="scroll-mt-24 border-b border-line">
      <div className="mx-auto max-w-260 px-6 py-14 md:px-10 md:py-18">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-5 max-w-[28ch] text-number font-medium leading-tight sm:text-page">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export const prose = "max-w-[66ch] text-body leading-body text-ink-2";
