import { HOME_LIMITS } from "./limits";

import type { EventWeek, WeekCard } from "@/events/week";
import { itemCards } from "@/events/weekView";
import { countFunding } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export interface HomeEvent {
  readonly key: string;
  readonly name: string;
  readonly path: string;
  /** "Today", "Sat". */
  readonly day: string;
  readonly today: boolean;
  /** The day it happens, YYYY-MM-DD in Buffalo time. */
  readonly date: string;
  readonly place: string;
}

export interface HomeJob {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  /** Only pay the employer posted; null when they didn't. */
  readonly pay: string | null;
  readonly path: string;
}

export interface HomeWeek {
  readonly today: string;
  readonly figures: {
    readonly newJobs: number;
    readonly events: number;
    readonly programsOpen: number;
  };
  readonly events: readonly HomeEvent[];
  /** The week's newest openings, newest first. */
  readonly jobs: readonly HomeJob[];
}

function dayWord(date: string, today: string): string {
  if (date === today) {
    return "Today";
  }
  return formatBuffaloDate(date, {
    weekday: "short",
    month: undefined,
    day: undefined,
    year: undefined,
  });
}

function homeEvent(card: WeekCard, today: string): HomeEvent {
  return {
    key: card.key,
    name: card.name,
    path: card.path,
    day: dayWord(card.date, today),
    today: card.date === today,
    date: card.date,
    place: card.venue ?? card.host,
  };
}

/**
 * A few of the week's events, spread across its days: one per day (the
 * one with the host's cover when a day has one), then a second on a busy
 * day, each event once however often it repeats. Runs that cover the whole
 * week are context, not a night out, and stay on /events.
 */
export function selectWorthLeaving(
  week: Pick<EventWeek, "days" | "today">,
  limit: number = HOME_LIMITS.events,
): HomeEvent[] {
  const byDay = week.days.map((day) =>
    [...day.allDay, ...Object.values(day.hours).flat()]
      .flatMap(itemCards)
      // Those are in "Next up for builders", above.
      .filter((card) => !card.forBuilders)
      .sort(
        (left, right) =>
          (left.start ?? -1) - (right.start ?? -1) ||
          left.name.localeCompare(right.name),
      ),
  );
  const picked: WeekCard[] = [];
  const seen = new Set<string>();
  // A host that lists each day of a run as its own event (a library's
  // puzzle table, Tuesday to Saturday) gives every day its own page, so the
  // same name at the same place counts as the one event too.
  const run = (card: WeekCard) =>
    `${card.name.toLowerCase()}|${(card.venue ?? card.host).toLowerCase()}`;
  const fresh = (card: WeekCard) =>
    !seen.has(card.path) && !seen.has(run(card));
  const take = (card: WeekCard | undefined) => {
    if (!card || picked.length >= limit || !fresh(card)) {
      return;
    }
    seen.add(card.path);
    seen.add(run(card));
    picked.push(card);
  };
  // One a day, a cover first, so the week reads as a week.
  const covered = new Set<number>();
  byDay.forEach((cards, index) => {
    const pick = cards.find((card) => card.imagePath && fresh(card));
    if (pick && picked.length < limit) {
      take(pick);
      covered.add(index);
    }
  });
  byDay.forEach((cards, index) => {
    if (!covered.has(index)) {
      take(cards.find(fresh));
    }
  });
  // Then a second on a busy day: covers first, then the rest.
  for (const card of byDay.flat()) {
    if (card.imagePath) {
      take(card);
    }
  }
  for (const card of byDay.flat()) {
    take(card);
  }
  return picked
    .sort(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        (left.start ?? -1) - (right.start ?? -1),
    )
    .map((card) => homeEvent(card, week.today));
}

type NewJob = Pick<
  BuffaloNowJob,
  "id" | "title" | "employer" | "pay" | "detailPath"
> & { readonly firstSeenAt: string };

/**
 * The openings first seen on the week's newest days, in the list's own order
 * within a day, one per employer so a single employer's batch isn't the list.
 */
export function newestJobs(
  newJobs: readonly NewJob[],
  limit: number = HOME_LIMITS.jobs,
): HomeJob[] {
  const dayOf = (job: NewJob) => todayIso(new Date(job.firstSeenAt));
  const seen = new Set<string>();
  return [...newJobs]
    .sort((a, b) => dayOf(b).localeCompare(dayOf(a)))
    .filter((job) => {
      const fresh = !seen.has(job.employer);
      seen.add(job.employer);
      return fresh;
    })
    .slice(0, limit)
    .map((job) => ({
      id: job.id,
      title: job.title,
      employer: job.employer,
      pay: job.pay,
      path: job.detailPath,
    }));
}

/** The week on one page, from what the site already reads. */
export function buildHomeWeek({
  week,
  newJobs,
  programs,
}: {
  week: Pick<EventWeek, "days" | "today" | "count">;
  /** Jobs first seen this week, most useful to builders first. */
  newJobs: readonly NewJob[];
  /** The open programs, as /funding lists them. */
  programs: readonly FundingProgram[];
}): HomeWeek {
  const today = week.today;
  return {
    today,
    figures: {
      newJobs: newJobs.length,
      events: week.count,
      programsOpen: countFunding(today, programs).open,
    },
    events: selectWorthLeaving(week),
    jobs: newestJobs(newJobs),
  };
}
