import type { OrganizationChanges } from "./changes";
import { countLabel } from "./summary";

import type { FirstSeenLedger } from "@/changes/firstSeen";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import type { RecordEvent } from "@/record/visitMemory";
import { DAY_MS } from "@/time/duration";

type LedgerDates = Pick<FirstSeenLedger, "updatedAt" | "jobs" | "events">;

/** A job key's source: keys are `<sourceId>:<id or title>`. */
const sourceOf = (key: string) => key.split(":", 1)[0]!;

/** When each source's first posting entered the ledger. */
function sourceStarts(ledger: LedgerDates): Map<string, number> {
  const starts = new Map<string, number>();
  for (const [key, entry] of Object.entries(ledger.jobs)) {
    const at = Date.parse(entry.firstSeenAt);
    const source = sourceOf(key);
    const known = starts.get(source);
    if (known === undefined || at < known) {
      starts.set(source, at);
    }
  }
  return starts;
}

/**
 * Role record ids this organization's page can call new: first listed inside
 * the week before the ledger's latest refresh. Postings that arrived with the
 * first read of a job board we had just added are skipped; they were already
 * posted, so they are new to Buffalo Projects, not new openings.
 */
export function newRoleIds(
  jobs: OrganizationPublicProjectionV1["jobs"],
  ledger: LedgerDates,
  windowDays = 7,
): ReadonlySet<string> {
  const since = Date.parse(ledger.updatedAt) - windowDays * DAY_MS;
  const starts = sourceStarts(ledger);
  const fresh = new Set<string>();
  for (const job of jobs) {
    const entry = ledger.jobs[job.recordId];
    if (!entry) {
      continue;
    }
    const at = Date.parse(entry.firstSeenAt);
    if (at > since && at !== starts.get(sourceOf(job.recordId))) {
      fresh.add(job.recordId);
    }
  }
  return fresh;
}

const dayAtNoon = (date: string) => Date.parse(`${date}T12:00:00Z`);

/**
 * What a returning visitor should be told changed, from the job history and
 * the first-seen ledger. Days are Buffalo calendar days, placed at noon so a
 * visit earlier the same day still sees that day's changes.
 */
export function organizationRecordEvents(
  changes: OrganizationChanges | null,
  events: OrganizationPublicProjectionV1["events"],
  ledger: LedgerDates,
  windowDays = 30,
): readonly RecordEvent[] {
  const out: RecordEvent[] = [];
  for (const day of changes?.activeDays ?? []) {
    if (day.opened > 0) {
      out.push({
        id: `opened:${day.date}`,
        at: dayAtNoon(day.date),
        label: `${countLabel(day.opened, "role")} opened`,
      });
    }
    if (day.closed > 0) {
      out.push({
        id: `closed:${day.date}`,
        at: dayAtNoon(day.date),
        label: `${countLabel(day.closed, "role")} closed`,
      });
    }
  }
  const since = Date.parse(ledger.updatedAt) - windowDays * DAY_MS;
  for (const event of events) {
    const entry = ledger.events[event.recordId];
    const at = entry ? Date.parse(entry.firstSeenAt) : Number.NaN;
    if (Number.isFinite(at) && at > since) {
      out.push({
        id: `event:${event.recordId}`,
        at,
        label: `New event: ${event.name}`,
      });
    }
  }
  // Openings read before closings on the same day.
  return out.sort((a, b) => b.at - a.at || b.id.localeCompare(a.id));
}
