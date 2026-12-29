"use client";

import styles from "./EventWeek.module.css";
import type { WeekState } from "./weekState";

import { SaveSearchButton } from "@/alerts/SaveSearchButton";
import { Link } from "@/components/common/Link";
import {
  filterChipClass,
  filterStripClass,
} from "@/components/patterns/IndexFilters";
import {
  PageCover,
  type SourceStampProps,
} from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { eventsHref } from "@/events/eventsAddress";
import type { ShownWeek, WeekNow } from "@/events/weekShown";
import { sentence } from "@/events/weekWords";
import { cn } from "@/lib/utils";

/** A search saved from Events watches events. */
const EVENT_LAYER = ["event"] as const;

const WHEN_CHIPS = [
  [null, "This week"],
  ["today", "Today"],
  ["weekend", "This weekend"],
] as const;

const ONLY_CHIPS = [
  [null, "Everything"],
  ["builders", "For builders"],
  ["free", "Free"],
] as const;

/** The page's top: its name and what it is for. */
export function WeekHead({
  query,
  calendarPath,
  mapPath,
  stamp,
}: {
  query: string | null;
  calendarPath: string;
  mapPath: string;
  stamp: SourceStampProps | undefined;
}) {
  return (
    <PageCover
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={
        query === null ? "Events in Buffalo" : `Events matching “${query}”`
      }
      summary="Worth leaving the house for."
      stamp={stamp}
      actions={
        <>
          <Link href={mapPath}>Map</Link>
          <a href={calendarPath}>Add to calendar</a>
        </>
      }
    />
  );
}

function ChipCount({ value }: { value: number | undefined }) {
  return value === undefined ? null : (
    <span>{value.toLocaleString("en-US")}</span>
  );
}

/** The chips and the line that counts what is shown, on top of the week. */
export function WeekTools({
  shown,
  state: { only, setOnly, when, setWhen, query },
  clock,
  weekStart,
  newCount,
}: {
  shown: ShownWeek;
  state: WeekState;
  clock: WeekNow;
  /** The Monday of a week still to come; null for the week from today. */
  weekStart: string | null;
  newCount: number;
}) {
  const { filtered, period, span } = shown;
  const countOf = (span: "today" | "weekend" | null) =>
    shown.figures.find((figure) => figure.span === span)?.value;
  const nowNext = [
    clock.onNow > 0 ? `${clock.onNow.toLocaleString("en-US")} on now` : null,
    clock.next === null ? null : `next ${clock.next.toLocaleLowerCase()}`,
  ].filter(Boolean);
  return (
    <div className={styles["head"]}>
      <div className={cn(filterStripClass, styles["show"])}>
        <div role="group" aria-label="When" className={styles["chips"]}>
          {weekStart === null ? (
            WHEN_CHIPS.map(([value, label]) => (
              <Button
                variant="surface"
                key={label}
                type="button"
                className={filterChipClass}
                aria-pressed={when === value}
                onClick={() => setWhen(value)}
              >
                {label} <ChipCount value={countOf(value)} />
              </Button>
            ))
          ) : (
            <>
              <Link href={eventsHref({ only })} className={filterChipClass}>
                This week
              </Link>
              <Link
                href={eventsHref({ week: weekStart, only })}
                className={filterChipClass}
                aria-current="page"
              >
                {sentence(shown.weekOf)} <ChipCount value={countOf(null)} />
              </Link>
            </>
          )}
        </div>
        <div role="group" aria-label="Show" className={styles["chips"]}>
          {ONLY_CHIPS.map(([value, label]) => (
            <Button
              variant="surface"
              key={label}
              type="button"
              className={filterChipClass}
              aria-pressed={only === value}
              onClick={() => setOnly(value)}
            >
              {label}
            </Button>
          ))}
          {newCount > 0 ? (
            <Link href="/events?new=1" className={filterChipClass}>
              New this week <span>{newCount.toLocaleString("en-US")}</span>
            </Link>
          ) : null}
        </div>
        {query === null ? null : (
          <SaveSearchButton worded query={query} layers={EVENT_LAYER} />
        )}
      </div>
      <p className={styles["figure"]}>
        {/* Only the count is announced: the clock below changes each minute. */}
        <span aria-live="polite">
          {filtered
            ? `${shown.total.toLocaleString("en-US")} of ${shown.listed.toLocaleString("en-US")} `
            : ""}
          {/* A later week's chip already names it: only its days are left. */}
          {weekStart !== null && !filtered
            ? span
            : `${filtered ? period : sentence(period)} · ${span}`}
        </span>
        {nowNext.length > 0 ? (
          <span className={styles["nowNext"]}>{nowNext.join(" · ")}</span>
        ) : null}
      </p>
    </div>
  );
}
