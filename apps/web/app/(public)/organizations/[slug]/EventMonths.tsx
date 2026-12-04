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

/**
 * What a host has run, month by month: a bar per month on record, its past
 * dates quiet and the ones listed now in blue, an empty month left empty.
 * Only dates its sources listed while we read them; the list under it says
 * the same in words.
 */
export function EventMonths({ months }: { months: readonly EventMonth[] }) {
  if (months.length < 2) {
    return null;
  }
  const most = Math.max(...months.map((month) => month.past + month.upcoming));
  const first = months[0]!;
  const last = months.at(-1)!;
  return (
    <figure className={styles["months"]}>
      <figcaption className={styles["monthsCaption"]}>
        Events on record by month
        <span className={styles["monthsKey"]} aria-hidden="true">
          <span data-kind="past">Past</span>
          <span data-kind="upcoming">Listed now</span>
        </span>
      </figcaption>
      <div className={styles["monthsPlot"]}>
        <ol className={styles["monthBars"]}>
          {months.map((month) => {
            const total = month.past + month.upcoming;
            return (
              <li
                key={month.month}
                className={styles["monthBar"]}
                style={
                  {
                    "--past": month.past / most,
                    "--upcoming": month.upcoming / most,
                  } as CSSProperties
                }
              >
                <span className="sr-only">
                  {monthName(month.month, "long")}:{" "}
                  {total === 0
                    ? "none"
                    : [
                        month.past > 0 ? count(month.past, "past event") : null,
                        month.upcoming > 0
                          ? `${count(month.upcoming, "event")} listed`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                </span>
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
