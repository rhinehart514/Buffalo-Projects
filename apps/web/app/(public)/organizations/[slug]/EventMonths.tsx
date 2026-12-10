import type { CSSProperties } from "react";

import styles from "./OrganizationRecord.module.css";

import type { EventMonth } from "@/events/hostHistory";

function monthName(month: string, form: "short" | "long"): string {
  return new Intl.DateTimeFormat("en-US", {
    month: form,
    year: form === "long" ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${month}-15T12:00:00Z`));
}

function count(n: number, one: string): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : `${one}s`}`;
}

type Slot =
  | { readonly kind: "month"; readonly month: EventMonth }
  | { readonly kind: "gap"; readonly from: string; readonly months: number };

const total = (month: EventMonth) => month.past + month.upcoming;

/**
 * The months to draw: quiet months at either end are dropped, a single quiet
 * month stays as an empty bar, and a run of two or more folds into one gap,
 * so the strip is about months that had events.
 */
export function eventMonthSlots(months: readonly EventMonth[]): Slot[] {
  const first = months.findIndex((month) => total(month) > 0);
  const last =
    months.length - 1 - [...months].reverse().findIndex((m) => total(m) > 0);
  if (first < 0) {
    return [];
  }
  const slots: Slot[] = [];
  let quiet: EventMonth[] = [];
  const flush = () => {
    if (quiet.length === 1) {
      slots.push({ kind: "month", month: quiet[0]! });
    } else if (quiet.length > 1) {
      slots.push({ kind: "gap", from: quiet[0]!.month, months: quiet.length });
    }
    quiet = [];
  };
  for (const month of months.slice(first, last + 1)) {
    if (total(month) === 0) {
      quiet.push(month);
      continue;
    }
    flush();
    slots.push({ kind: "month", month });
  }
  return slots;
}

/**
 * What a host has run, month by month: a bar per month with events, its past
 * dates quiet and the ones listed now in blue. Only dates its sources listed
 * while we read them; the list under it says the same in words.
 */
export function EventMonths({ months }: { months: readonly EventMonth[] }) {
  const slots = eventMonthSlots(months);
  const active = slots.filter((slot) => slot.kind === "month");
  if (slots.length < 2) {
    return null;
  }
  const most = Math.max(...active.map((slot) => total(slot.month)));
  const first = active[0]!.month;
  const last = active.at(-1)!.month;
  return (
    <figure className={styles["months"]}>
      <figcaption className={styles["monthsCaption"]}>
        Events by month
        <span className={styles["monthsKey"]} aria-hidden="true">
          <span data-kind="past">Past</span>
          <span data-kind="upcoming">Listed now</span>
        </span>
      </figcaption>
      <div className={styles["monthsPlot"]}>
        <ol className={styles["monthBars"]}>
          {slots.map((slot) => {
            if (slot.kind === "gap") {
              return (
                <li
                  key={`gap-${slot.from}`}
                  className={styles["monthGap"]}
                  aria-hidden="true"
                  title={`${count(slot.months, "month")} without events`}
                >
                  …
                </li>
              );
            }
            const { month } = slot;
            const quiet = total(month) === 0;
            return (
              <li
                key={month.month}
                className={styles["monthBar"]}
                aria-hidden={quiet || undefined}
                style={
                  {
                    "--past": month.past / most,
                    "--upcoming": month.upcoming / most,
                  } as CSSProperties
                }
              >
                {quiet ? null : (
                  <span className="sr-only">
                    {monthName(month.month, "long")}:{" "}
                    {[
                      month.past > 0 ? count(month.past, "past event") : null,
                      month.upcoming > 0
                        ? `${count(month.upcoming, "event")} listed`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
                <span className={styles["monthStack"]} aria-hidden="true">
                  <span data-kind="upcoming" />
                  <span data-kind="past" />
                </span>
              </li>
            );
          })}
        </ol>
        <p className={styles["monthsRange"]} aria-hidden="true">
          <span>{monthName(first.month, "short")}</span>
          <span>{monthName(last.month, "short")}</span>
        </p>
      </div>
    </figure>
  );
}
