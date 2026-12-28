import { HOME_ROWS } from "./limits";

import type { EventWeek, WeekCard } from "@/events/week";
import { itemCards } from "@/events/weekView";
import {
  countFunding,
  FUNDING_PATH,
  fundingKeyDate,
  fundingProgramPath,
} from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { shortPay } from "@/jobs/shortPay";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import { SELLING_PATH, sellingPlacePath } from "@/selling/catalog";
import {
  SELLING_STATUS_LABELS,
  statusDate,
  townsLine,
} from "@/selling/display";
import type { SellingSearchOutput } from "@/selling/search";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/** One real thing on home, and the page that says the rest. */
export interface HomeRow {
  readonly href: string;
  readonly name: string;
  /** The employer, the venue, who runs it, the town. */
  readonly who: string;
  /** Its pay, day or deadline, only as its source states it. */
  readonly fact: string | null;
}

export interface HomeList {
  readonly id: "jobs" | "events" | "funding" | "places";
  readonly title: string;
  readonly href: string;
  /** The way to the whole list, with how many it holds: "All 1,762". */
  readonly all: string;
  readonly rows: readonly HomeRow[];
}

export interface HomeOpen {
  readonly lists: readonly HomeList[];
  /** Open jobs at each employer: the city behind the question. */
  readonly buildings: readonly number[];
}

const all = (count: number) => `All ${count.toLocaleString("en-US")}`;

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

const homeEvent = (card: WeekCard, today: string): HomeRow => ({
  href: card.path,
  name: card.name,
  who: card.venue ?? card.host,
  fact: dayWord(card.date, today),
});

/**
 * A few of the week's events, spread across its days: one per day (the
 * one with the host's cover when a day has one), then a second on a busy
 * day, each event once however often it repeats. Runs that cover the whole
 * week are context, not a night out, and stay on /events.
 */
export function selectWorthLeaving(
  week: Pick<EventWeek, "days" | "today">,
  limit: number = HOME_ROWS,
): HomeRow[] {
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
  "title" | "employer" | "pay" | "detailPath"
> & { readonly firstSeenAt: string };

/**
 * The openings first seen on the week's newest days, in the list's own order
 * within a day, one per employer so a single employer's batch isn't the list.
 */
export function newestJobs(
  newJobs: readonly NewJob[],
  limit: number = HOME_ROWS,
): HomeRow[] {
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
      href: job.detailPath,
      name: job.title,
      who: job.employer,
      fact: job.pay ? shortPay(job.pay) : null,
    }));
}

const shortDay = (date: string) =>
  formatBuffaloDate(date, { month: "short", year: undefined });

/** The next deadlines, then what is always open: /funding's own order. */
function fundingRow(program: FundingProgram): HomeRow {
  const date = fundingKeyDate(program);
  return {
    href: fundingProgramPath(program.id),
    name: program.name,
    who: program.organizer.name,
    fact: !date
      ? "Always open"
      : program.status === "upcoming"
        ? `Opens ${shortDay(date)}`
        : `By ${shortDay(date)}`,
  };
}

type SellingAnswerPlace = SellingSearchOutput["places"][number];

const placeRow = (place: SellingAnswerPlace): HomeRow => ({
  href: sellingPlacePath(place.id),
  name: place.name,
  who: townsLine(place.towns),
  fact: [SELLING_STATUS_LABELS[place.status], statusDate({ answer: place })]
    .filter(Boolean)
    .join(" "),
});

/** What home shows open now, from the same reads as the lists it opens. */
export function buildHomeOpen({
  week,
  jobs,
  newJobs,
  programs,
  places,
}: {
  week: Pick<EventWeek, "days" | "today" | "count">;
  /** Every open job. */
  jobs: readonly Pick<BuffaloNowJob, "employer">[];
  /** Jobs first seen this week. */
  newJobs: readonly NewJob[];
  /** The open programs, as /funding lists them. */
  programs: readonly FundingProgram[];
  places: Pick<SellingSearchOutput, "places" | "total">;
}): HomeOpen {
  const at = new Map<string, number>();
  for (const { employer } of jobs) {
    at.set(employer, (at.get(employer) ?? 0) + 1);
  }
  const lists: HomeList[] = [
    {
      id: "jobs",
      title: "New jobs",
      href: "/jobs",
      all: all(jobs.length),
      rows: newestJobs(newJobs),
    },
    {
      id: "events",
      title: "Events this week",
      href: "/events",
      all: all(week.count),
      rows: selectWorthLeaving(week),
    },
    {
      id: "funding",
      title: "Funding",
      href: FUNDING_PATH,
      all: all(countFunding(week.today, programs).open),
      rows: programs.slice(0, HOME_ROWS).map(fundingRow),
    },
    {
      id: "places",
      title: "Places to sell",
      href: SELLING_PATH,
      all: all(places.total),
      rows: places.places.slice(0, HOME_ROWS).map(placeRow),
    },
  ];
  return {
    // A quiet week's empty list isn't shown.
    lists: lists.filter(({ rows }) => rows.length > 0),
    buildings: [...at.values()],
  };
}
