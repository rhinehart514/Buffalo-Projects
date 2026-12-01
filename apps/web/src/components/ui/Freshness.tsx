import { cva } from "class-variance-authority";

import { Icon } from "./Icon";

import { cn } from "@/lib/utils";

export type FreshnessState = "new" | "current" | "stale" | "closed";

const DEFAULT_LABEL: Record<FreshnessState, string> = {
  new: "New today",
  current: "Confirmed at the source",
  stale: "Last confirmed on an earlier check",
  closed: "Closed",
};

const freshnessVariants = cva("ui-freshness", {
  variants: {
    size: { sm: "ui-freshness-sm", md: "ui-freshness-md" },
  },
  defaultVariants: { size: "md" },
});

/**
 * Whether a record is still true at its source, as a mark: a live dot for
 * new, a check for confirmed this run, a dashed ring for confirmed only on
 * an earlier check, a dash for closed. The mark is never the only signal: the word is its accessible name,
 * and lists that use it also say the word in the group heading.
 */
export function Freshness({
  state,
  label,
  size = "md",
  className,
}: {
  state: FreshnessState;
  /** Overrides the spoken word, e.g. "Confirmed 06:12". */
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      data-slot="freshness"
      data-state={state}
      role="img"
      aria-label={label ?? DEFAULT_LABEL[state]}
      className={cn(freshnessVariants({ size }), className)}
    >
      {state === "current" ? (
        <Icon name="check" size={14} />
      ) : state === "closed" ? (
        <Icon name="minus" size={14} />
      ) : null}
    </span>
  );
}
