import { type EventWeek, itemCards, type WeekCard } from "@/events/week";
import { fundingProgramPath } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { fundingAward } from "@/funding/display";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import { dayNumber, formatBuffaloDate } from "@/time/buffaloDate";

/** How many events, jobs and deadlines the week shows before "All". */
export const HOME_LIMITS = { events: 4, jobs: 8, deadlines: 3 } as const;

/** A deadline this close is "closing soon". */
export const CLOSING_WITHIN_DAYS = 40;

export interface HomeEvent {
  readonly key: string;
  readonly name: string;
  readonly path: string;
  /** "Today · 7:30 PM", "Sat", as the host gave it. */
  readonly when: string;
  readonly today: boolean;
  /** The day it happens, YYYY-MM-DD in Buffalo time. */
  readonly date: string;
  readonly place: string;
  readonly host: string;
  /** The host's own cover, when the event has one. */
  readonly imagePath: string | null;
}

export interface HomeJob {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  /** Only pay the employer posted; null when they didn't. */
  readonly pay: string | null;
  readonly path: string;
}

export interface HomeDeadline {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly days: number;
  /** "Dec 23", the organizer's own date. */
  readonly closes: string;
  readonly organizer: string;
  readonly award: string | null;
}

export interface HomeWeek {
  readonly today: string;
  readonly figures: {
    readonly newJobs: number;
    readonly events: number;
    readonly programsOpen: number;
  };
  readonly events: readonly HomeEvent[];
  readonly jobs: readonly HomeJob[];
  readonly closing: readonly HomeDeadline[];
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
    when: [dayWord(card.date, today), card.timeLabel]
      .filter(Boolean)
      .join(" · "),
    today: card.date === today,
    date: card.date,
    place: card.venue ?? card.host,
    host: card.host,
    imagePath: card.imagePath,
  };
}

/**
 * A few of the week's events, spread across its days: one per day (the
 * one with the host's cover when a day has one), then a second on a busy
 * day, each event once however often it repeats. Runs that cover the whole week are context,
 * not a night out, and stay on /events.
 */
export function selectWorthLeaving(
  week: Pick<EventWeek, "days" | "today">,
  limit: number = HOME_LIMITS.events,
): HomeEvent[] {
  const byDay = week.days.map((day) =>
    [...day.allDay, ...Object.values(day.hours).flat()]
      .flatMap(itemCards)
      .sort(
        (left, right) =>
          (left.start ?? -1) - (right.start ?? -1) ||
          left.name.localeCompare(right.name),
      ),
  );
  const picked: WeekCard[] = [];
  const seen = new Set<string>();
  const take = (card: WeekCard | undefined) => {
    if (!card || picked.length >= limit || seen.has(card.path)) {
      return;
    }
    seen.add(card.path);
    picked.push(card);
  };
  const fresh = (card: WeekCard) => !seen.has(card.path);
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

/** Days from today to a stated deadline, both Buffalo calendar days. */
function daysUntil(deadline: string, today: string): number {
  return dayNumber(deadline) - dayNumber(today);
}

/**
 * Programs whose stated deadline falls within the next forty days, soonest
 * first. Rolling programs and ones that open later have no countdown.
 */
export function selectClosingSoon(
  programs: readonly FundingProgram[],
  today: string,
  limit: number = HOME_LIMITS.deadlines,
): HomeDeadline[] {
  return programs
    .flatMap((program) => {
      if (program.status !== "deadline" || !program.deadline) {
        return [];
      }
      const days = daysUntil(program.deadline, today);
      if (days < 0 || days > CLOSING_WITHIN_DAYS) {
        return [];
      }
      return [
        {
          id: program.id,
          name: program.name,
          path: fundingProgramPath(program.id),
          days,
          closes: formatBuffaloDate(program.deadline, {
            month: "short",
            year: undefined,
          }),
          organizer: program.organizer.name,
          award: fundingAward(program),
        },
      ];
    })
    .sort(
      (left, right) =>
        left.days - right.days || left.name.localeCompare(right.name),
    )
    .slice(0, limit);
}

/** Open now: a deadline still ahead, or rolling. Not ones that open later. */
export function countProgramsOpen(
  programs: readonly FundingProgram[],
  today: string,
): number {
  return programs.filter((program) =>
    program.status === "rolling"
      ? true
      : program.status === "deadline" &&
        program.deadline !== null &&
        program.deadline >= today,
  ).length;
}

/** The week on one page, from what the site already reads. */
export function buildHomeWeek({
  week,
  newJobs,
  programs,
}: {
  week: Pick<EventWeek, "days" | "today" | "count">;
  /** Jobs first seen this week, most useful to builders first. */
  newJobs: readonly Pick<
    BuffaloNowJob,
    "id" | "title" | "employer" | "pay" | "detailPath"
  >[];
  /** The open programs, as /funding lists them. */
  programs: readonly FundingProgram[];
}): HomeWeek {
  const today = week.today;
  return {
    today,
    figures: {
      newJobs: newJobs.length,
      events: week.count,
      programsOpen: countProgramsOpen(programs, today),
    },
    events: selectWorthLeaving(week),
    jobs: newJobs.slice(0, HOME_LIMITS.jobs).map((job) => ({
      id: job.id,
      title: job.title,
      employer: job.employer,
      pay: job.pay,
      path: job.detailPath,
    })),
    closing: selectClosingSoon(programs, today),
  };
}
