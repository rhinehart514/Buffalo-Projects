"use client";

import type { ReactNode } from "react";

import { Disclosure } from "@/components/ui";
import { cn } from "@/lib/utils";

interface SourceThreadProps {
  facts: ReactNode;
  inference: ReactNode;
  unknowns: ReactNode;
  source: ReactNode;
  className?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const THREAD_STEPS = [
  ["Confirmed facts", "facts"],
  ["Inference", "inference"],
  ["Still unknown", "unknowns"],
  ["Originating source", "source"],
] as const;

export function SourceThread({
  facts,
  inference,
  unknowns,
  source,
  className,
  defaultOpen = false,
  open,
  onOpenChange,
}: SourceThreadProps) {
  const content = { facts, inference, unknowns, source };

  return (
    <Disclosure
      title="Why shown"
      summary="Facts, inference, unknowns, and source"
      meta="Explanation"
      defaultOpen={open === undefined ? defaultOpen : undefined}
      open={open}
      onOpenChange={onOpenChange}
      className={cn("source-thread", className)}
      panelClassName="source-thread-panel"
    >
      <div data-slot="source-thread" className="relative py-1">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-[5px] top-3 w-3 overflow-visible text-success"
          viewBox="0 0 12 100"
          preserveAspectRatio="none"
        >
          <path
            d="M6 0 V100"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <dl className="grid gap-4">
          {THREAD_STEPS.map(([label, key]) => (
            <div
              key={key}
              className="relative grid gap-1 pl-7 sm:grid-cols-[132px_minmax(0,1fr)] sm:gap-5"
            >
              <span
                aria-hidden="true"
                className="absolute left-0 top-[0.42rem] size-3 border border-success bg-background"
              />
              <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
                {label}
              </dt>
              <dd className="m-0 text-[13px] leading-5 text-foreground-secondary">
                {content[key]}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Disclosure>
  );
}
