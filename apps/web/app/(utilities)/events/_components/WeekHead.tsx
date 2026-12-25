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
  PageCrumbs,
  SourceStamp,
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

/** The page bar, the chips and the line that counts what is shown. */
export function WeekHead({
  shown,
  state: { only, setOnly, when, setWhen, query },
  clock,
  weekStart,
  calendarPath,
  mapPath,
  stamp,
  newCount,
}: {
  shown: ShownWeek;
  state: WeekState;
  clock: WeekNow;
  /** The Monday of a week still to come; null for the week from today. */
  weekStart: string | null;
  calendarPath: string;
  mapPath: string;
  stamp: SourceStampProps | undefined;
  newCount: number;
}) {
  const { filtered, period, span } = shown;
  const nowNext = [
    clock.onNow > 0 ? `${clock.onNow.toLocaleString("en-US")} on now` : null,
    clock.next === null ? null : `next ${clock.next.toLocaleLowerCase()}`,
  ].filter(Boolean);
  return (
    <>
      <PageCrumbs
        crumbs={[{ label: "Buffalo Projects", href: "/" }]}
        title={
          query === null ? "Events in Buffalo" : `Events matching “${query}”`
        }
        figures={shown.figures.map((figure) => ({
          label: figure.label,
          value: figure.value.toLocaleString("en-US"),
        }))}
        actions={
          <>
            <Link href={mapPath}>Map</Link>
            <a href={calendarPath}>Add to calendar</a>
          </>
        }
      />
      <header className={styles["head"]}>
        <div className={styles["lede"]}>
          <p className={styles["voice"]}>Worth leaving the house for.</p>
          {stamp ? <SourceStamp {...stamp} /> : null}
        </div>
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
                  {label}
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
                  {sentence(shown.weekOf)}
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
      </header>
    </>
  );
}
