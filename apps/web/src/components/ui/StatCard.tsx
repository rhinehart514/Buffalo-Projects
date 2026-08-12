import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { CardMeta } from "./Card";

import { cn } from "@/lib/utils";

export interface StatCardProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> {
  label: ReactNode;
  value: ReactNode;
  suffix?: ReactNode;
  delta?: ReactNode;
  deltaTone?: "up" | "muted";
  progress?: number;
  action?: ReactNode;
  layout?: "stacked" | "split" | "meter" | "ring";
  surface?: "flat" | "solid";
}

/**
 * A count or ratio in the surrounding reading flow.
 *
 * The flat, stacked form is intentional: a number is not automatically a
 * dashboard card. `ring` remains as a compatibility alias for the quieter
 * inline meter and should not be used in new work.
 */
export function StatCard({
  label,
  value,
  suffix,
  delta,
  deltaTone = "muted",
  progress = 0,
  action,
  layout = "stacked",
  surface = "flat",
  className,
  ...props
}: StatCardProps) {
  const number = (
    <div className="flex items-baseline gap-1.5">
      <span className="text-3xl font-semibold tabular-nums leading-none text-foreground sm:text-4xl">
        {value}
      </span>
      {suffix ? (
        <span className="text-base text-muted-foreground">{suffix}</span>
      ) : null}
    </div>
  );
  const deltaLine = delta ? (
    <p
      className={cn(
        "text-xs",
        deltaTone === "up" ? "text-success" : "text-muted-foreground",
      )}
    >
      {delta}
    </p>
  ) : null;
  const meta = <CardMeta>{label}</CardMeta>;

  let inner: ReactNode;
  if (layout === "split") {
    inner = (
      <>
        <div className="min-w-0">
          {meta}
          {deltaLine ? <div className="mt-1.5">{deltaLine}</div> : null}
        </div>
        {number}
      </>
    );
  } else if (layout === "meter" || layout === "ring") {
    inner = (
      <div className="w-full">
        <div className="flex items-baseline justify-between gap-2">
          {meta}
          {deltaLine}
        </div>
        <div className="mt-3">{number}</div>
        <div
          aria-hidden="true"
          className="mt-3 h-px overflow-hidden bg-foreground/[0.12]"
        >
          <div
            className="h-full bg-[hsl(var(--success))]"
            style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }}
          />
        </div>
      </div>
    );
  } else {
    inner = (
      <div className="w-full">
        <div className="flex items-start justify-between gap-2">
          {meta}
          {action}
        </div>
        <div className="mt-3">{number}</div>
        {deltaLine ? <div className="mt-2">{deltaLine}</div> : null}
      </div>
    );
  }

  const surfaceClass = {
    flat: "border-t border-border pt-3",
    solid: "rounded-control border border-border bg-card p-4",
  }[surface];
  const rowClass =
    layout === "split" ? "flex items-center justify-between gap-4" : "";

  return (
    <div
      data-slot="stat-card"
      data-layout={layout === "ring" ? "meter" : layout}
      data-surface={surface}
      className={cn(surfaceClass, rowClass, className)}
      {...props}
    >
      {inner}
    </div>
  );
}
