"use client";

import {
  type CSSProperties,
  type MouseEvent,
  Suspense,
  useMemo,
  useState,
} from "react";

import styles from "./EventWeek.module.css";
import type { WeekBrowsing } from "./WeekCards";
import { WeekDayList } from "./WeekDayList";
import { WeekGrid } from "./WeekGrid";
import { WeekHead, WeekTools } from "./WeekHead";
import { WeekInspector } from "./WeekInspector";
import { PLAIN_WEEK, useWeekState, type WeekState } from "./weekState";

import { Link } from "@/components/common/Link";
import { Empty } from "@/components/patterns/Empty";
import type { SourceStampProps } from "@/components/patterns/PageHead";
import { PageSheet } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { LookedForBeacon } from "@/demand/LookedForBeacon";
import { useBuffaloClock } from "@/events/useBuffaloClock";
import type { EventWeek as Week } from "@/events/week";
import {
  type ShownWeek,
  showWeek,
  weekCards,
  weekNow,
  weekToday,
} from "@/events/weekShown";

/*
 * The week (picked 2026-12-09): seven days side by side, each night out a
 * white frame at its hour, a host's busy day folded into one pile, and the
 * pick opened in a floating inspector. It is a page in the shell's B-prime
 * parts: flat ground, the title and the week's number, chips on the right.
 * Narrow, it becomes one day at a time with the days as a strip.
 * `?when=today` and `?when=weekend` narrow it to those days; they replace
 * the old /tonight and /events/this-weekend pages. `?week=2027-01-04` is a
 * later week, Monday to Sunday: the same page with no today in it.
 */

/** Below this the inspector folds away and a card opens its own page. */
const DESKTOP = "(min-width: 900px)";

interface WeekProps {
  readonly week: Week;
  readonly calendarPath: string;
  readonly mapPath: string;
  /** Whose word the week is and when we last checked: `SourceStamp`. */
  readonly stamp?: SourceStampProps | undefined;
  /** A week still to come, opened by `?week=`: no today, no weekend chip. */
  readonly later?: boolean;
  /** How many were first listed this week: the chip to `?new=1`. */
  readonly newCount?: number;
}

/*
 * /events is prerendered, and reading the address needs a Suspense boundary.
 * Its fallback is the same week with nothing picked, so the static page and
 * crawlers still get every event.
 */
export function EventWeek(props: WeekProps) {
  return (
    <Suspense fallback={<WeekBody {...props} state={PLAIN_WEEK} />}>
      <AddressedWeek {...props} />
    </Suspense>
  );
}

function AddressedWeek(props: WeekProps) {
  return <WeekBody {...props} state={useWeekState()} />;
}

function WeekBody({
  week,
  calendarPath,
  mapPath,
  stamp,
  later = false,
  newCount = 0,
  state,
}: WeekProps & { readonly state: WeekState }) {
  const { only, query, selected, setSelected } = state;
  const when = later ? null : state.when;
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  // Today comes from the reader's clock, not the build's: /events is cached,
  // and a page built before midnight must not call yesterday TODAY.
  const now = useBuffaloClock();
  const today = later ? "" : weekToday(week, now);
  const shown = useMemo(
    () => showWeek(week, { only, query, when, later }, today),
    [week, only, query, when, later, today],
  );
  const clock = useMemo(
    () => weekNow(shown.days, now, today),
    [shown, now, today],
  );
  const cards = useMemo(() => weekCards(week), [week]);
  const picked = selected ? cards.get(selected) : undefined;

  /** On a desktop a card opens in the inspector; on a phone, its page. */
  const onSelect = (key: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.button !== 0 ||
      !window.matchMedia(DESKTOP).matches
    ) {
      return;
    }
    event.preventDefault();
    setSelected(selected === key ? null : key);
  };
  const onToggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
  const browsing: WeekBrowsing = {
    selected,
    onSelect,
    open,
    onToggle,
    now,
    statusOf: clock.statusOf,
  };

  return (
    <div
      className={styles["page"]}
      data-picked={picked ? "" : undefined}
      style={{ "--days": shown.days.length } as CSSProperties}
    >
      <WeekHead
        shown={shown}
        query={state.query}
        calendarPath={calendarPath}
        mapPath={mapPath}
        stamp={stamp}
      />
      <PageSheet>
        <WeekTools
          shown={shown}
          state={state}
          clock={clock}
          weekStart={later ? week.start : null}
          newCount={newCount}
        />
        {/* Only this week was searched, so one match is an answer. */}
        {later || when !== null || only !== null ? null : (
          <LookedForBeacon
            kind="event"
            query={query}
            results={shown.empty ? 0 : Number.POSITIVE_INFINITY}
          />
        )}
        {shown.empty ? (
          <NothingShown
            shown={shown}
            state={state}
            narrowed={when !== null}
            mapPath={mapPath}
          />
        ) : (
          <div className={styles["board"]}>
            <WeekGrid
              shown={shown}
              today={today}
              nowMinutes={clock.minutes}
              browsing={browsing}
            />
            <WeekDayList
              shown={shown}
              today={today}
              dayParam={state.dayParam}
              onDay={state.setDay}
              browsing={browsing}
            />
            {picked ? (
              <WeekInspector
                card={picked}
                week={week}
                shown={shown}
                onClose={() => setSelected(null)}
              />
            ) : null}
          </div>
        )}
      </PageSheet>
    </div>
  );
}

function NothingShown({
  shown: { filtered, period },
  state: { only, setOnly, setWhen, query, clearQuery },
  narrowed,
  mapPath,
}: {
  shown: ShownWeek;
  state: WeekState;
  /** Only some of the week's days are being looked at. */
  narrowed: boolean;
  mapPath: string;
}) {
  const showEverything = () => {
    if (query !== null) {
      clearQuery();
    }
    setOnly(null);
  };
  return (
    <Empty
      headingAs="h2"
      title={
        query !== null
          ? `Nothing ${period} matches “${query}”`
          : filtered
            ? `Nothing ${only === "free" ? "free" : "for builders"} ${period}`
            : `Nothing listed ${period}`
      }
      action={
        <span className={styles["chips"]}>
          {filtered || narrowed ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => (filtered ? showEverything() : setWhen(null))}
            >
              {filtered ? "Show everything" : "Show the whole week"}
            </Button>
          ) : null}
          {query === null ? null : (
            <ButtonLink
              variant="ghost"
              size="sm"
              render={
                <Link href={`${mapPath}&q=${encodeURIComponent(query)}`} />
              }
            >
              Search every date
            </ButtonLink>
          )}
        </span>
      }
    />
  );
}
