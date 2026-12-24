import type {
  BuffaloNowEvent,
  BuffaloNowJob,
  BuffaloNowProjection,
} from "./buffaloNow";

import { firstSeenSince, type FirstSeenLedger } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { DAY_MS } from "@/time/duration";

export const NEW_WINDOW_DAYS = 7;

/** The page lists at most this many of each; the rest are counted. */
export const NEW_THIS_WEEK_LIMITS = { jobs: 120, events: 80, employers: 30 };

export interface NewThisWeekEmployer {
  employer: string;
  employerPath: string;
  openings: number;
  firstSeenAt: string;
}

export interface NewThisWeek {
  /** The newest snapshot folded into the ledger; the window ends here. */
  asOf: string;
  since: string;
  jobs: Array<BuffaloNowJob & { firstSeenAt: string }>;
  events: Array<BuffaloNowEvent & { firstSeenAt: string }>;
  /**
   * Openings that came in with the first read of a job board we added this
   * week, by employer, most openings first. They were already posted when we
   * added the board, so they are not counted as new jobs.
   */
  addedEmployers?: NewThisWeekEmployer[];
}

/** A job key's source: keys are `<sourceId>:<id or title>`. */
const sourceOf = (key: string) => key.split(":", 1)[0]!;

/** When each source's first job entered the ledger. */
function sourceFirstSeen(ledger: FirstSeenLedgerDates): Map<string, string> {
  const first = new Map<string, string>();
  for (const [key, entry] of Object.entries(ledger.jobs)) {
    const source = sourceOf(key);
    const known = first.get(source);
    if (!known || Date.parse(entry.firstSeenAt) < Date.parse(known)) {
      first.set(source, entry.firstSeenAt);
    }
  }
  return first;
}

type FirstSeenLedgerDates = Pick<
  FirstSeenLedger,
  "updatedAt" | "jobs" | "events"
>;

/**
 * Current jobs and upcoming events whose first committed snapshot falls in
 * the week before the latest refresh. Jobs from the first read of a board
 * added this week are grouped by employer instead. Jobs most relevant to builders (Jev's
 * accepted builder fit) come first; unknown fit sorts last. "First seen" is the ledger's record of
 * the first snapshot containing the record, not the source's posting date.
 */
export function selectNewThisWeek(
  projection: BuffaloNowProjection,
  ledger: FirstSeenLedgerDates = FIRST_SEEN_LEDGER,
): NewThisWeek {
  const since = new Date(
    Date.parse(ledger.updatedAt) - NEW_WINDOW_DAYS * DAY_MS,
  ).toISOString();
  const newJobs = firstSeenSince(ledger.jobs, since);
  const newEvents = firstSeenSince(ledger.events, since);
  const sourceStart = sourceFirstSeen(ledger);
  const seenJobs = projection.data.jobs.flatMap((job) => {
    const firstSeenAt = newJobs.get(job.id);
    return firstSeenAt ? [{ ...job, firstSeenAt }] : [];
  });
  // A board's first read brings in everything it already listed; those
  // openings are new to the index, not new postings.
  const isFirstRead = (job: { id: string; firstSeenAt: string }) =>
    sourceStart.get(sourceOf(job.id)) === job.firstSeenAt;
  const employers = new Map<string, NewThisWeekEmployer>();
  for (const job of seenJobs.filter(isFirstRead)) {
    const known = employers.get(job.employerPath);
    employers.set(
      job.employerPath,
      known
        ? { ...known, openings: known.openings + 1 }
        : {
            employer: job.employer,
            employerPath: job.employerPath,
            openings: 1,
            firstSeenAt: job.firstSeenAt,
          },
    );
  }
  return {
    asOf: ledger.updatedAt,
    since,
    addedEmployers: [...employers.values()].sort(
      (left, right) =>
        right.openings - left.openings ||
        left.employer.localeCompare(right.employer),
    ),
    jobs: seenJobs
      .filter((job) => !isFirstRead(job))
      .sort(
        (left, right) =>
          (right.builderFit ?? -1) - (left.builderFit ?? -1) ||
          right.firstSeenAt.localeCompare(left.firstSeenAt) ||
          left.employer.localeCompare(right.employer) ||
          left.title.localeCompare(right.title),
      ),
    events: projection.data.events
      .flatMap((event) => {
        const firstSeenAt = newEvents.get(event.id);
        return firstSeenAt && event.upcomingDate
          ? [{ ...event, firstSeenAt }]
          : [];
      })
      // Most useful to builders first (Jev's builder-fit score, unscored
      // last), then soonest.
      .sort(
        (left, right) =>
          (right.builderFit ?? -1) - (left.builderFit ?? -1) ||
          (left.upcomingDate ?? "").localeCompare(right.upcomingDate ?? "") ||
          left.name.localeCompare(right.name),
      ),
  };
}
