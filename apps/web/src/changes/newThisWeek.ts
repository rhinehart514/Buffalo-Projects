import {
  firstSeenSince,
  FirstSeenLedgerSchema,
  type FirstSeenLedger,
} from "./firstSeen";

import ledgerJson from "@/data/first-seen.json";
import type {
  BuffaloNowEvent,
  BuffaloNowJob,
  BuffaloNowProjection,
} from "@/queries/buffaloNow";

export const FIRST_SEEN_LEDGER: FirstSeenLedger =
  FirstSeenLedgerSchema.parse(ledgerJson);

export const NEW_WINDOW_DAYS = 7;

export interface NewThisWeek {
  /** The newest snapshot folded into the ledger; the window ends here. */
  asOf: string;
  since: string;
  jobs: Array<BuffaloNowJob & { firstSeenAt: string }>;
  events: Array<BuffaloNowEvent & { firstSeenAt: string }>;
}

/**
 * Current jobs and upcoming events whose first committed snapshot falls in
 * the week before the latest refresh. Jobs most relevant to builders (Jev's
 * accepted builder fit) come first; unknown fit sorts last. "First seen" is the ledger's record of
 * the first snapshot containing the record, not the source's posting date.
 */
export function selectNewThisWeek(
  projection: BuffaloNowProjection,
  ledger: FirstSeenLedger = FIRST_SEEN_LEDGER,
): NewThisWeek {
  const since = new Date(
    Date.parse(ledger.updatedAt) - NEW_WINDOW_DAYS * 86_400_000,
  ).toISOString();
  const newJobs = firstSeenSince(ledger.jobs, since);
  const newEvents = firstSeenSince(ledger.events, since);
  return {
    asOf: ledger.updatedAt,
    since,
    jobs: projection.data.jobs
      .flatMap((job) => {
        const firstSeenAt = newJobs.get(job.id);
        return firstSeenAt ? [{ ...job, firstSeenAt }] : [];
      })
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
