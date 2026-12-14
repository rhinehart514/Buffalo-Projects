import {
  checkDataSchema,
  measureDataSchema,
  recordEventSchema,
  recordSourceSchema,
  type EventKind,
  type RecordEvent,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, sourceStandsBehind, type ActorGrant } from "./core";
import {
  MEASURE_DAYS,
  QUIET_DAYS,
  projectMeasures,
  type ProjectMeasures,
} from "./measures";
import { loadProject } from "./store";

// A project's readings (docs/product.md, 12/14): our own measures, read only
// from evidence a connected source wrote itself (`sourceStandsBehind`), plus
// the one plain fact that heads it. What the table, the project page and
// buffalo.project show. Never a number someone typed.

/** The kinds of evidence the timeline draws, one lane each, in plain words. */
export const LANES = ["made", "live", "checked", "used", "sold"] as const;
export type Lane = (typeof LANES)[number];

const LANE_OF: Partial<Record<EventKind, Lane>> = {
  commit: "made",
  deploy: "live",
  release: "live",
  check: "checked",
  reading: "used",
  order: "sold",
};

/** Measures that count people using the thing; stars, issues and the like don't. */
const USAGE_MEASURE =
  /^(users?|customers?|installs?|units in field|visitors?|people reached)$/iu;
/** A deploy stored before 12/14 may be a preview: it's progress, not going live. */
const NOT_PRODUCTION = /\b(preview|staging|development|dev|test)\b/iu;

function laneOf(event: RecordEvent): Lane | null {
  if (event.kind === "measure") {
    const data = measureDataSchema.safeParse(event.data).data;
    return data && USAGE_MEASURE.test(data.name) ? "used" : null;
  }
  if (event.kind === "deploy" && NOT_PRODUCTION.test(event.title)) {
    return "made";
  }
  return LANE_OF[event.kind] ?? null;
}

/**
 * What the measures read: a snapshot of a number (stars, visitors) is not a
 * day worked, and a preview deploy is progress but did not go live.
 */
function asMeasureEvent(event: RecordEvent) {
  if (event.kind === "measure" || event.kind === "reading") {
    return [];
  }
  if (event.kind === "deploy" && NOT_PRODUCTION.test(event.title)) {
    return [{ kind: "commit" as const, at: event.at }];
  }
  return [{ kind: event.kind, at: event.at }];
}

/** Evidence is read a page at a time, newest first, up to this much. */
const PAGE = 2000;
const WINDOW_LIMIT = 20_000;
const DAY_MS = 86_400_000;

export interface ProjectReadings {
  /** The first day of the twelve-week window, Buffalo date (YYYY-MM-DD). */
  readonly from: string;
  readonly measures: ProjectMeasures;
  /** Kinds of connected sources whose evidence counts. Empty: nothing to read. */
  readonly connected: readonly SourceKind[];
  /** Per lane, how many pieces of evidence landed each day, oldest first. */
  readonly lanes: Readonly<Record<Lane, readonly number[]>>;
  /** Pieces of evidence each week: the raw activity, beside days worked. */
  readonly weekEvents: readonly number[];
  readonly lastEvidenceAt: string | null;
  /** Whole days since the last evidence; null when there was none. */
  readonly sinceEvidence: number | null;
  /** Fourteen days or more without evidence: the row greys. */
  readonly quiet: boolean;
  /** One true fact about the project, never advice. */
  readonly focus: string;
  /** Agent help is not measured yet: null until it is. */
  readonly agentHelp: null;
}

function laneDays(
  events: readonly RecordEvent[],
  first: number,
): Record<Lane, number[]> {
  const lanes = Object.fromEntries(
    LANES.map((lane) => [lane, Array.from({ length: MEASURE_DAYS }, () => 0)]),
  ) as Record<Lane, number[]>;
  for (const event of events) {
    const lane = laneOf(event);
    const day = buffaloDay(Date.parse(event.at)) - first;
    if (lane && day >= 0 && day < MEASURE_DAYS) {
      lanes[lane][day]! += 1;
    }
  }
  return lanes;
}

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function buffaloDay(instant: number): number {
  return Math.floor(
    Date.parse(`${dayFormat.format(instant)}T00:00:00Z`) / DAY_MS,
  );
}

const longDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  month: "short",
  day: "numeric",
});

/**
 * The fact that heads a project: the first true line of stale, broken, not
 * connected, slowing, moving. Facts only; it never says what to do.
 */
export function focusLine(input: {
  readonly connected: readonly SourceKind[];
  readonly measures: ProjectMeasures;
  readonly lastEvidenceAt: string | null;
  readonly sinceEvidence: number | null;
  readonly failedCheck: string | null;
}): string {
  const { measures } = input;
  if (
    input.lastEvidenceAt &&
    input.sinceEvidence !== null &&
    input.sinceEvidence >= QUIET_DAYS
  ) {
    return `Quiet for ${input.sinceEvidence} days. The last progress read was ${longDate.format(Date.parse(input.lastEvidenceAt))}.`;
  }
  if (input.failedCheck) {
    return `Its last check failed: ${input.failedCheck}.`;
  }
  if (input.connected.length === 0) {
    return "No source is connected, so nothing has been read yet.";
  }
  if (!input.lastEvidenceAt) {
    return "A source is connected and nothing has been read from it in twelve weeks.";
  }
  const pace = measures.pace.at(-1) ?? null;
  if (pace !== null && pace < 1) {
    return `Slower than usual: ${pace.toFixed(1)}× its usual pace this week.`;
  }
  return `${measures.daysWorked} of the last 28 days had progress.`;
}

/** Readings from a project's sources and events: pure, so tests hold it. */
export function readingsFrom(
  sources: readonly RecordSource[],
  events: readonly RecordEvent[],
  now: Date,
): ProjectReadings {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const sourced = events.filter(
    (event) =>
      sourceStandsBehind(event, byId.get(event.sourceId ?? "") ?? null) !==
      null,
  );
  const measures = projectMeasures(sourced.flatMap(asMeasureEvent), now);
  const today = buffaloDay(now.getTime());
  const first = today - MEASURE_DAYS + 1;
  const lanes = laneDays(sourced, first);
  const weekEvents = Array.from({ length: MEASURE_DAYS / 7 }, (_, w) =>
    LANES.reduce(
      (total, lane) =>
        total + lanes[lane].slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0),
      0,
    ),
  );
  const lastEvidenceAt =
    sourced
      .map((event) => event.at)
      .filter((at) => Date.parse(at) <= now.getTime())
      .sort()
      .at(-1) ?? null;
  const sinceEvidence = lastEvidenceAt
    ? today - buffaloDay(Date.parse(lastEvidenceAt))
    : null;
  const connected = [
    ...new Set(
      sources.filter((source) => source.countsPublicly).map((s) => s.kind),
    ),
  ];
  const lastCheck = sourced
    .filter((event) => event.kind === "check")
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
  const check = lastCheck
    ? checkDataSchema.safeParse(lastCheck.data).data
    : undefined;
  return {
    from: new Date((first + 0.5) * DAY_MS).toISOString().slice(0, 10),
    measures,
    connected,
    lanes,
    weekEvents,
    lastEvidenceAt,
    sinceEvidence,
    quiet: sinceEvidence === null || sinceEvidence >= QUIET_DAYS,
    focus: focusLine({
      connected,
      measures,
      lastEvidenceAt,
      sinceEvidence,
      failedCheck:
        check?.result === "fail" && !check.simulated ? check.name : null,
    }),
    agentHelp: null,
  };
}

/** A project's readings, for anyone who may read the project. */
export async function readProjectReadings(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<ProjectReadings> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  return readReadingsAfterCheck(db, projectId, now);
}

/**
 * The readings themselves, with no check of who asks. Only for a caller that
 * has already decided the asker may read them: readProjectReadings above, and
 * a Team's table for a project its owners put in the team (teamLinksStore.ts).
 */
export async function readReadingsAfterCheck(
  db: Firestore,
  projectId: string,
  now: Date,
): Promise<ProjectReadings> {
  const base = projectRef(db, projectId);
  const since = new Date(
    now.getTime() - (MEASURE_DAYS + 1) * DAY_MS,
  ).toISOString();
  const window = base
    .collection(RECORD_COLLECTIONS.events)
    .where("at", ">=", since)
    .orderBy("at", "desc");
  const readWindow = async () => {
    // Newest first, so a very busy project keeps its recent evidence.
    const docs = [];
    let page = await window.limit(PAGE).get();
    docs.push(...page.docs);
    while (page.size === PAGE && docs.length < WINDOW_LIMIT) {
      page = await window.startAfter(page.docs.at(-1)!).limit(PAGE).get();
      docs.push(...page.docs);
    }
    return docs;
  };
  const [sources, eventDocs] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    readWindow(),
  ]);
  const events = { docs: eventDocs };
  return readingsFrom(
    sources.docs.flatMap((doc) => {
      const parsed = recordSourceSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data] : [];
    }),
    events.docs.flatMap((doc) => {
      const parsed = recordEventSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data] : [];
    }),
    now,
  );
}
