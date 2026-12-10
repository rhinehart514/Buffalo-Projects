import type { Actor, EventKind } from "@buffalo/schema";

import { WATCH_JOB } from "./core";

// The two numbers that decide the builder side (docs/product.md, Builders,
// "What we count"), counted weekly and for non-admins only:
//   1. builders whose project record updated from evidence in the last 7 days
//   2. shared links opened by someone other than the owner
// plus the February 28, 2027 test: builders who kept a record current for
// four straight weeks. Pure: the reader in adoptionStore.ts hands it rows.
// Counts only; no name, email or id ever leaves this module.

/** The fields of one record event this module reads. */
export interface AdoptionEvent {
  readonly projectId: string;
  readonly kind: EventKind;
  /** When the record stored it: "updated" means stored, not when it happened. */
  readonly recordedAt: string;
  readonly actor: Actor;
  readonly sourceId: string | null;
}

/**
 * One shared project and its counted opens: a share link from the workspace
 * (recordShareLinks, read at /s/[token]) or an older Exchange of kind "share".
 */
export interface AdoptionShare {
  /** The builder who sent it. */
  readonly ownerUid: string;
  /** Visits by the person it was sent to, half an hour apart at least. */
  readonly opens: readonly string[];
}

export interface AdoptionWeek {
  /** Inclusive start and exclusive end, ISO instants. */
  readonly start: string;
  readonly end: string;
  /** Non-admin builders with at least one evidence event on a project they own. */
  readonly evidenceBuilders: number;
  /** Of those, builders with evidence other than the nightly site check. */
  readonly evidenceBuildersBeyondNightly: number;
  /** Opens of non-admin builders' shared projects. */
  readonly sharedOpens: number;
  /** Distinct shared projects opened at least once. */
  readonly sharesOpened: number;
}

export interface AdoptionReport {
  readonly at: string;
  /** Oldest first; the last week is the seven days ending at `at`. */
  readonly weeks: readonly AdoptionWeek[];
  /** Non-admin builders with evidence in each of the last four weeks. */
  readonly fourStraightWeeks: number;
  /** product.md: fewer than this many by the deadline re-decides the builder side. */
  readonly target: { readonly builders: 10; readonly by: "2027-02-28" };
}

const WEEK_MS = 7 * 86_400_000;
export const ADOPTION_WEEKS = 8;

/** Kinds the record writes about itself; never evidence of work. */
const INTERNAL_KINDS: ReadonlySet<EventKind> = new Set([
  "loop",
  "source",
  "project",
]);

/**
 * Whether an event was read from a connected source rather than typed or
 * written by an agent: the source's own adapter wrote it (commits, releases,
 * deploys, orders, readings, checks), or the record's nightly watch read the
 * site itself. Agents, people, grid sync and other system jobs never count.
 */
export function isEvidence(event: AdoptionEvent): boolean {
  if (INTERNAL_KINDS.has(event.kind)) {
    return false;
  }
  const { actor } = event;
  if (actor.kind === "source") {
    // Only a source's own key writes as it. Older adapter writes left
    // sourceId empty; one naming a different source proves nothing.
    return event.sourceId === null || event.sourceId === actor.sourceId;
  }
  return (
    actor.kind === "system" && actor.job === WATCH_JOB && event.kind === "check"
  );
}

/**
 * The scheduled site read, which runs whether or not the builder does
 * anything: the watch job's checks, and the checks the nightly record-read
 * writes through the site adapter (read/write.ts, readSiteInto).
 */
function isNightlyCheck(event: AdoptionEvent): boolean {
  const { actor } = event;
  return (
    actor.kind === "system" ||
    (actor.kind === "source" &&
      actor.adapter === "site" &&
      event.kind === "check")
  );
}

export function adoptionReport(input: {
  readonly events: readonly AdoptionEvent[];
  /** Each project's owners, by project id. */
  readonly owners: ReadonlyMap<string, readonly string[]>;
  /** Uids of admins, left out of every count. */
  readonly admins: ReadonlySet<string>;
  readonly shares: readonly AdoptionShare[];
  readonly now: Date;
  readonly weeks?: number;
}): AdoptionReport {
  const count = Math.max(4, input.weeks ?? ADOPTION_WEEKS);
  const end = input.now.getTime();
  const weekOf = (iso: string): number | null => {
    const t = Date.parse(iso);
    if (!Number.isFinite(t) || t >= end) {
      return null;
    }
    const back = Math.floor((end - t) / WEEK_MS);
    return back < count ? count - 1 - back : null;
  };
  const builders = Array.from({ length: count }, () => new Set<string>());
  const beyondNightly = Array.from({ length: count }, () => new Set<string>());
  for (const event of input.events) {
    const week = weekOf(event.recordedAt);
    if (week === null || !isEvidence(event)) {
      continue;
    }
    for (const uid of input.owners.get(event.projectId) ?? []) {
      if (input.admins.has(uid)) {
        continue;
      }
      builders[week]!.add(uid);
      if (!isNightlyCheck(event)) {
        beyondNightly[week]!.add(uid);
      }
    }
  }
  const opens = new Array<number>(count).fill(0);
  const opened = new Array<number>(count).fill(0);
  for (const share of input.shares) {
    if (input.admins.has(share.ownerUid)) {
      continue;
    }
    const hit = new Set<number>();
    for (const at of share.opens) {
      const week = weekOf(at);
      if (week !== null) {
        opens[week]! += 1;
        hit.add(week);
      }
    }
    for (const week of hit) {
      opened[week]! += 1;
    }
  }
  const lastFour = builders.slice(-4);
  const fourStraightWeeks = [...lastFour[0]!].filter((uid) =>
    lastFour.every((week) => week.has(uid)),
  ).length;
  return {
    at: input.now.toISOString(),
    weeks: builders.map((set, index) => ({
      start: new Date(end - (count - index) * WEEK_MS).toISOString(),
      end: new Date(end - (count - 1 - index) * WEEK_MS).toISOString(),
      evidenceBuilders: set.size,
      evidenceBuildersBeyondNightly: beyondNightly[index]!.size,
      sharedOpens: opens[index]!,
      sharesOpened: opened[index]!,
    })),
    fourStraightWeeks,
    target: { builders: 10, by: "2027-02-28" },
  };
}
