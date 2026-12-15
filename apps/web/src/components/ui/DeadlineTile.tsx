import type { ReactNode } from "react";

/**
 * DeadlineTile - a date someone must act by, as a count of days on a well:
 * the days a mono figure with its unit under it, the program beside. Light like every surface
 * (Jacob, 2026-12-14: no black cards). Under one day it says "Today". The
 * caller counts the days from the source's own date.
 */
export function DeadlineTile({
  days,
  title,
  detail = null,
  className,
}: {
  /** Whole days left, from today to the deadline. */
  days: number;
  /** What closes: "apply by Dec 23", or the program's name. */
  title: ReactNode;
  /** One quiet line under it: where it closes, or what it offers. */
  detail?: ReactNode;
  className?: string;
}) {
  const left = Math.max(0, Math.floor(days));
  const unit = left === 1 ? "day" : "days";
  return (
    <div data-slot="deadline-tile" className={className}>
      <span data-part="count" aria-hidden>
        {left === 0 ? "Today" : left.toLocaleString("en-US")}
        {left === 0 ? null : <span data-part="unit">{unit}</span>}
      </span>
      <span data-part="copy">
        <strong>
          <span className="sr-only">
            {left === 0 ? "Today:" : `${left} ${unit} left:`}
          </span>{" "}
          {title}
        </strong>
        {detail ? (
          <span data-part="detail">
            <span className="sr-only">.</span> {detail}
          </span>
        ) : null}
      </span>
    </div>
  );
}
