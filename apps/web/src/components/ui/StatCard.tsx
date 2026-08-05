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

function StatRing({
  value,
  suffix,
  progress,
}: {
  value: ReactNode;
  suffix?: ReactNode;
  progress: number;
}) {
  const radius = 15.5;
  const circumference = 2 * Math.PI * radius;
  const dash = Math.max(0, Math.min(1, progress)) * circumference;

  return (
    <div className="relative size-[88px] shrink-0">
      <svg viewBox="0 0 36 36" className="size-full -rotate-90">
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="hsl(var(--foreground) / 0.1)"
          strokeWidth="2.5"
        />
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="hsl(var(--success))"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
        />
      </svg>
      <div className="absolute inset-0 flex items-baseline justify-center gap-0.5">
        <span className="text-[26px] font-semibold tabular-nums leading-none text-foreground">
          {value}
        </span>
        {suffix ? (
          <span className="text-xs text-muted-foreground">{suffix}</span>
        ) : null}
      </div>
    </div>
  );
}

/** A count, ratio, or progress measurement with explicit layout and surface axes. */
export function StatCard({
  label,
  value,
  suffix,
  delta,
  deltaTone = "muted",
  progress = 0,
  action,
  layout = "split",
  surface = "solid",
  className,
  ...props
}: StatCardProps) {
  const number = (
    <div className="flex items-baseline gap-1.5">
      <span className="text-4xl font-semibold tabular-nums leading-none text-foreground sm:text-5xl">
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
  } else if (layout === "meter") {
    inner = (
      <div className="w-full">
        <div className="flex items-baseline justify-between gap-2">
          {meta}
          {deltaLine}
        </div>
        <div className="mt-3">{number}</div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]">
          <div
            className="h-full rounded-full bg-[hsl(var(--success))]"
            style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }}
          />
        </div>
      </div>
    );
  } else if (layout === "ring") {
    inner = (
      <>
        <StatRing value={value} suffix={suffix} progress={progress} />
        <div className="min-w-0">
          {meta}
          {deltaLine ? <div className="mt-1.5">{deltaLine}</div> : null}
        </div>
      </>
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
    flat: "border-t border-border pt-5",
    solid: "rounded-2xl border border-border bg-card p-5",
  }[surface];
  const rowClass =
    layout === "split"
      ? "flex items-center justify-between gap-4"
      : layout === "ring"
        ? "flex items-center gap-4"
        : "";

  return (
    <div className={cn(surfaceClass, rowClass, className)} {...props}>
      {inner}
    </div>
  );
}
