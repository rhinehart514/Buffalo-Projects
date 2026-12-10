import type { ReactNode } from "react";

/**
 * DeadlineTile - a date someone must act by, as a count of days on an ink
 * tile: "32 days · Luminate". The one dark surface in the product, so a
 * deadline is the first thing seen on any page that has one. Under one day
 * it says "Today". The caller counts the days from the source's own date.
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
      </span>
      <span data-part="copy">
        <strong>
          <span className="sr-only">
            {left === 0 ? "Today:" : `${left} ${unit} left:`}
          </span>{" "}
          {left === 0 ? null : <span aria-hidden>{unit} · </span>}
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
