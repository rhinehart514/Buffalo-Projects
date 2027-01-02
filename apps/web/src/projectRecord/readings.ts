import {
  checkDataSchema,
  measureDataSchema,
  orderDataSchema,
  recordSourceSchema,
  type EventKind,
  type ProjectStatus,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  type SourceKind,
  SOURCE_KIND_FACTS,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { agentHelp, type AgentHelp } from "./agentHelp";
import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import {
  authorize,
  countsInPublic,
  readBySource,
  releaseCounts,
  sourceStandsBehind,
  stageFrom,
  unread,
  type ActorGrant,
} from "./core";
import { readStoredEvent } from "./eventLogStore";
import { fundingCountOf } from "./funding";
import {
  arrivalsOf,
  arrivedSince,
  evidenceOf,
  PRESENCE_MINUTES,
  presenceOf,
  type Arrivals,
  type Arrived,
  type Evidence,
  type EvidenceWindow,
  type Presence,
} from "./glance";
import {
  projectHealth,
  type HealthFunding,
  type ProjectHealth,
} from "./health";
import {
  MEASURE_DAYS,
  QUIET_DAYS,
  projectMeasures,
  type MeasureEvent,
  type ProjectMeasures,
} from "./measures";
import {
  keepReadings,
  keptReadings,
  type KeptEntry,
  type ReadingsAudience,
} from "./readingsCache";
import {
  NOT_PRODUCTION,
  SKELETON_KINDS,
  skeletonOf,
  USAGE_NAME,
  type SkeletonTrackSlots,
} from "./skeleton";
import { readProjectFacts } from "./sourceReadStore";
import { loadProject } from "./store";

import {
  addDays,
  buffaloDayNumber,
  buffaloEpoch,
  BUFFALO_TIME_ZONE,
  calendarDay,
} from "@/time/buffaloDate";
import { DAY_MS, HOUR_MS, MINUTE_MS } from "@/time/duration";

// A project's readings (docs/product.md): our own measures, read only
// from evidence a connected source wrote itself (`readBySource`), plus the
// one plain fact that heads it. What the table, the project page and
// buffalo.project show to the project's own people. A private source
// (Stripe, Plausible, a private repo) counts there only when the caller asks
// for `privateSources`; a public card and a Team's table never do. For those
// same people only, work their own agent reported on a source we never read
// counts too, and `reported` says how much of it there is. Stage, a
// public page and anything a reader of ours already read never take a word
// for it.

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

/** How many orders a source's daily total covers; null for anything else. */
function ordersIn(event: RecordEvent): number | null {
  return event.kind === "order"
    ? (orderDataSchema.safeParse(event.data).data?.orders ?? null)
    : null;
}

/** The source an event came from, when the caller knows it. */
type SourceOf = (event: RecordEvent) => RecordSource | null;

function laneOf(event: RecordEvent, sourceOf: SourceOf): Lane | null {
  // A video, an event hosted or a listing is people taking part, not going live.
  if (releaseCounts(event, sourceOf(event)) === "used") {
    return "used";
  }
  if (event.kind === "measure") {
    const data = measureDataSchema.safeParse(event.data).data;
    return data && USAGE_NAME.test(data.name) ? "used" : null;
  }
  if (event.kind === "deploy" && NOT_PRODUCTION.test(event.title)) {
    return "made";
  }
  return LANE_OF[event.kind] ?? null;
}

/**
 * What the measures read: a snapshot of a number (stars, visitors) is not a
 * day worked, a site check is when we looked, not when anyone worked (it
 * feeds Live only), and a preview deploy is progress but did not go live.
 */
function asMeasureEvent(
  event: RecordEvent,
  sourceOf: SourceOf,
): MeasureEvent[] {
  // A check is our own nightly read of the project, not work its team did:
  // counting it made every project with a site "worked" every day, so none
  // went quiet, a failing one included. An issue closing or a pull request
  // merging is read only when a handoff waits on it, so it is no measure of
  // work; the commits it brought already are.
  if (
    event.kind === "measure" ||
    event.kind === "reading" ||
    event.kind === "check" ||
    event.kind === "issue" ||
    event.kind === "merge"
  ) {
    return [];
  }
  if (
    (event.kind === "deploy" && NOT_PRODUCTION.test(event.title)) ||
    releaseCounts(event, sourceOf(event)) === "used"
  ) {
    return [{ kind: "commit" as const, at: event.at }];
  }
  // A day's total came at no hour we know, so it is no sitting and no hour.
  return [
    { kind: event.kind, at: event.at, wholeDay: ordersIn(event) !== null },
  ];
}

/** Evidence is read a page at a time, newest first, up to this much. */
const PAGE = 2000;
const WINDOW_LIMIT = 20_000;
/** Older evidence read per kind for the skeleton. */
const HISTORY_PER_KIND = 200;
/**
 * Bump when anything readingsFrom reports changes meaning or shape, so
 * readings kept before a deploy are worked out again. readingsCache.test.ts
 * fails when they changed and this didn't.
 */
export const READINGS_VERSION = 2;
/** Instants something arrived, kept to answer `since`; an older one is read fresh. */
const KEPT_ARRIVALS = 100;
/**
 * The longest readings are kept. Every write drops them, so this is only the
 * limit on being wrong if one ever doesn't.
 */
const KEPT_FOR_MS = 6 * HOUR_MS;

export interface ProjectReadings {
  /** The first day of the twelve-week window, Buffalo date (YYYY-MM-DD). */
  readonly from: string;
  readonly measures: ProjectMeasures;
  /**
   * Kinds of connected sources whose evidence counts (private ones only with
   * `privateSources`). Empty: nothing to read.
   */
  readonly connected: readonly SourceKind[];
  /** Set when Square is one of them: the only one selling, or beside Stripe. */
  readonly square?: "only" | "beside" | undefined;
  /** Per lane, how many pieces of evidence landed each day, oldest first. */
  readonly lanes: Readonly<Record<Lane, readonly number[]>>;
  /**
   * Per counted source, how many pieces of evidence it wrote each day,
   * oldest first: what Sources draws for each source.
   */
  readonly sourceDays: Readonly<Record<string, readonly number[]>>;
  /** People a site's analytics said it reached, each day, oldest first. */
  readonly reached: readonly number[];
  /** Pieces of evidence each week: the raw activity, beside days worked. */
  readonly weekEvents: readonly number[];
  readonly lastEvidenceAt: string | null;
  /** Whole days since the last evidence; null when there was none. */
  readonly sinceEvidence: number | null;
  /** Fourteen days or more without evidence: the row greys. */
  readonly quiet: boolean;
  /** One true fact about the project, never advice. */
  readonly focus: string;
  /**
   * Of the commits its repositories recorded, the share an AI agent co-wrote,
   * week by week (agentHelp.ts), from the same evidence as the measures.
   */
  readonly agentHelp: AgentHelp;
  /** When a source was last read for this project; null before any read. */
  readonly checkedAt: string | null;
  /**
   * On the back burner (stored as status paused): out of the main table, its
   * sources not read nightly, its record kept. Only a person moves it.
   */
  readonly backBurner: boolean;
  /** Skeleton slots, each filled only by evidence a source wrote itself. */
  readonly skeleton: readonly SkeletonTrackSlots[];
  /**
   * Which measures a connected source can report at all. False: no source
   * that could say it is connected, so a screen shows the empty slot naming
   * one, never a 0. A 0 shows only when a source that reports it read none.
   */
  readonly reports: MeasureReports;
  /**
   * What each number is made of (glance.ts): counts by kind and source, and
   * the newest few records, per window a measure reads.
   */
  readonly evidence: Readonly<Record<EvidenceWindow, Evidence>>;
  /** What arrived since the caller's `since`; null when nothing did or none was asked. */
  readonly arrived: Arrived | null;
  /**
   * The agent on it now: a focus recorded in the last thirty minutes. Only
   * for the project's own people (`privateSources`); null otherwise.
   */
  readonly presence: Presence | null;
  /**
   * Its health (health.ts): parts of checks against its Stage, from the same
   * evidence as the measures; funding counted beside it for its own people.
   */
  readonly health: ProjectHealth;
  /**
   * How much of the above a person or their agent reported on a source no
   * reader of ours has read. Always zero unless `privateSources`.
   */
  readonly reported: Reported;
}

/** Evidence counted on someone's word, not read by one of our readers. */
export interface Reported {
  readonly events: number;
  readonly sourceIds: readonly string[];
}

/** The kinds of work a person or their agent may report on an unread source. */
const REPORTED_KINDS: ReadonlySet<RecordEvent["kind"]> = new Set([
  "commit",
  "release",
  "deploy",
  "measure",
]);

export interface MeasureReports {
  /** Days worked, pace, sessions, when and quiet: any source but visitors. */
  readonly progress: boolean;
  /**
   * Went live: a deploy source; a package, whose every version is dated
   * going out; or a repository or shop that has ever shown a release (one
   * with none can't say). A channel, events page or campaign counts toward
   * Used, never live.
   */
  readonly live: boolean;
  /** Agent help: the share of saved work, read from a repository. */
  readonly saved: boolean;
}

const showsProgress = (kind: SourceKind) =>
  SOURCE_KIND_FACTS[kind].work !== null;

/** Which measures these sources can report, from what they have ever shown. */
export function measureReports(
  connected: readonly SourceKind[],
  skeleton: readonly SkeletonTrackSlots[],
  liveInWindow: boolean,
): MeasureReports {
  const liveSlot = skeleton.some((track) =>
    track.slots.some((slot) => slot.id === "live" && slot.filled),
  );
  return {
    progress: connected.some(showsProgress),
    live: connected.some((kind) => {
      const { wentLive } = SOURCE_KIND_FACTS[kind];
      return (
        wentLive === "always" ||
        (wentLive !== null && (liveInWindow || liveSlot))
      );
    }),
    saved: connected.includes("repo"),
  };
}

function laneDays(
  events: readonly RecordEvent[],
  first: number,
  sourceOf: SourceOf,
): Record<Lane, number[]> {
  const lanes = Object.fromEntries(
    LANES.map((lane) => [lane, Array.from({ length: MEASURE_DAYS }, () => 0)]),
  ) as Record<Lane, number[]>;
  for (const event of events) {
    const lane = laneOf(event, sourceOf);
    const day = buffaloDayNumber(Date.parse(event.at)) - first;
    if (lane && day >= 0 && day < MEASURE_DAYS) {
      lanes[lane][day]! += ordersIn(event) ?? 1;
    }
  }
  return lanes;
}

const longDate = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
});

/**
 * The fact that heads a project: the first true line of stale, broken, not
 * connected, slowing, moving. Facts only; it never says what to do.
 */
export function focusLine(input: {
  readonly backBurner?: boolean;
  readonly connected: readonly SourceKind[];
  readonly measures: ProjectMeasures;
  readonly lastEvidenceAt: string | null;
  readonly sinceEvidence: number | null;
  readonly failedCheck: string | null;
}): string {
  const { measures } = input;
  if (input.backBurner) {
    return "On the back burner: its sources aren’t read nightly.";
  }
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
  if (!input.connected.some(showsProgress)) {
    return "Nothing connected shows work on it yet.";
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

/**
 * Health now, and at the end of each of the last twelve weeks over what had
 * been read by then, so its line shows how it got here. A past week ends with
 * its Buffalo day, so its point holds still all day.
 */
function healthOverWeeks(
  sources: readonly RecordSource[],
  sourced: readonly RecordEvent[],
  history: readonly RecordEvent[],
  now: Date,
): ProjectHealth {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const sourceOf: SourceOf = (event) => byId.get(event.sourceId ?? "") ?? null;
  const at = (then: Date) => {
    const by = (event: RecordEvent) => Date.parse(event.at) <= then.getTime();
    const events = sourced.filter(by);
    return projectHealth({
      sources,
      sourced: events,
      measures: projectMeasures(
        events.flatMap((event) => asMeasureEvent(event, sourceOf)),
        then,
      ),
      // Stage from any time: a payment read last year still proves Paid.
      stage: stageFrom([...history.filter(by), ...events], sources),
      now: then,
    });
  };
  const today = calendarDay(now);
  const weeks = Array.from({ length: MEASURE_DAYS / 7 - 1 }, (_, w) => {
    const next = addDays(today, 1 - (MEASURE_DAYS / 7 - 1 - w) * 7);
    return at(new Date(buffaloEpoch(next, "00:00") - 1)).score;
  });
  const current = at(now);
  return { ...current, weeks: [...weeks, current.score] };
}

interface FoldOptions {
  readonly status?: ProjectStatus;
  /** Older evidence for the skeleton, from before the twelve weeks. */
  readonly history?: readonly RecordEvent[];
  /**
   * Count what a private source read itself too (Stripe, Plausible): only
   * for the project's own people and their agents.
   */
  readonly privateSources?: boolean;
  /** When each source was last read, as the reader stored it. */
  readonly readAt?: readonly string[];
}

/**
 * Readings that hold for the rest of the Buffalo day while nothing is
 * recorded, and what the parts that depend on who asks and when are worked
 * out from (`answer`). This is what is kept.
 */
interface FoldedReadings {
  readonly readings: ProjectReadings;
  readonly arrivals: readonly Arrivals[];
  /** `arrivals` holds everything after this instant; null: everything. */
  readonly arrivalsAfter: string | null;
  /** Recent agent focuses, for presence; none unless `privateSources`. */
  readonly focuses: readonly RecordEvent[];
}

/** The readings one caller gets: what arrived since they looked, who is on it now, funding. */
function answer(
  folded: FoldedReadings,
  now: Date,
  options: {
    readonly since?: string | null | undefined;
    readonly funding?: HealthFunding | null | undefined;
  },
): ProjectReadings {
  return {
    ...folded.readings,
    arrived: options.since
      ? arrivedSince(folded.arrivals, options.since)
      : null,
    presence: presenceOf(folded.focuses, now),
    health: { ...folded.readings.health, funding: options.funding ?? null },
  };
}

/** Readings from a project's sources and events: pure, so tests hold it. */
export function readingsFrom(
  sources: readonly RecordSource[],
  events: readonly RecordEvent[],
  now: Date,
  options: FoldOptions & {
    /** When the reader last looked: what arrived after it comes back as `arrived`. */
    readonly since?: string | null;
    /** Open funding programs its confirmed facts meet, for its own people. */
    readonly funding?: HealthFunding | null;
  } = {},
): ProjectReadings {
  return answer(foldReadings(sources, events, now, options), now, options);
}

function foldReadings(
  sources: readonly RecordSource[],
  events: readonly RecordEvent[],
  now: Date,
  options: FoldOptions,
): FoldedReadings {
  const backBurner = options.status === "paused";
  // A source not confirmed yet is read for nothing and connects nothing; a
  // repository not shown to be theirs yet counts for its own people only.
  const counted = sources.filter(
    (source) =>
      !unread(source) && (options.privateSources || countsInPublic(source)),
  );
  const byId = new Map(counted.map((source) => [source.id, source]));
  const ownRead = (event: RecordEvent) =>
    readBySource(event, byId.get(event.sourceId ?? "") ?? null);
  // Sources our own reader has ever written for. What anyone reports on one
  // of these is never counted: the reader already said it.
  const readSources = new Set(
    [...(options.history ?? []), ...events]
      .filter(ownRead)
      .map((event) => event.sourceId),
  );
  // Work a person or their agent reported on a source no reader of ours has
  // read (a private repository, a tool we have no reader for): counted for
  // the project's own people only, and never on a public page.
  const isReported = (event: RecordEvent) =>
    options.privateSources === true &&
    REPORTED_KINDS.has(event.kind) &&
    (event.actor.kind === "agent" || event.actor.kind === "person") &&
    byId.has(event.sourceId ?? "") &&
    !readSources.has(event.sourceId);
  const bySource = (event: RecordEvent) =>
    options.privateSources
      ? ownRead(event) || isReported(event)
      : sourceStandsBehind(event, byId.get(event.sourceId ?? "") ?? null) !==
        null;
  const sourced = events.filter(bySource);
  const reportedEvents = sourced.filter(isReported);
  const reported: Reported = {
    events: reportedEvents.length,
    sourceIds: [...new Set(reportedEvents.flatMap((e) => e.sourceId ?? []))],
  };
  const sourceOf: SourceOf = (event) => byId.get(event.sourceId ?? "") ?? null;
  const measures = projectMeasures(
    sourced.flatMap((event) => asMeasureEvent(event, sourceOf)),
    now,
  );
  const today = buffaloDayNumber(now.getTime());
  const first = today - MEASURE_DAYS + 1;
  const lanes = laneDays(sourced, first, sourceOf);
  const sourceDays: Record<string, number[]> = Object.fromEntries(
    counted.map((source) => [
      source.id,
      Array.from({ length: MEASURE_DAYS }, () => 0),
    ]),
  );
  const reached = Array.from({ length: MEASURE_DAYS }, () => 0);
  for (const event of sourced) {
    const day = buffaloDayNumber(Date.parse(event.at)) - first;
    if (day < 0 || day >= MEASURE_DAYS) {
      continue;
    }
    const days = sourceDays[event.sourceId ?? ""];
    if (days) {
      days[day]! += 1;
    }
    if (event.kind === "measure") {
      const data = measureDataSchema.safeParse(event.data).data;
      if (data && /^people reached$/iu.test(data.name)) {
        reached[day]! += data.value;
      }
    }
  }
  const weekEvents = Array.from({ length: MEASURE_DAYS / 7 }, (_, w) =>
    LANES.reduce(
      (total, lane) =>
        total + lanes[lane].slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0),
      0,
    ),
  );
  // Progress or use only: our nightly check, and a count a source re-reads
  // every night (open issues, contributors), say nothing anyone did.
  const lastEvidenceAt =
    sourced
      .filter(
        (event) =>
          asMeasureEvent(event, sourceOf).length > 0 ||
          laneOf(event, sourceOf) === "used",
      )
      .map((event) => event.at)
      .filter((at) => Date.parse(at) <= now.getTime())
      .sort()
      .at(-1) ?? null;
  const sinceEvidence = lastEvidenceAt
    ? today - buffaloDayNumber(Date.parse(lastEvidenceAt))
    : null;
  const connected = [...new Set(counted.map((source) => source.kind))];
  const sellers = counted.filter((source) => source.kind === "payments");
  const squares = sellers.filter((source) =>
    source.key.startsWith("payments:square/"),
  );
  const lastCheck = sourced
    .filter((event) => event.kind === "check")
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
  const check = lastCheck
    ? checkDataSchema.safeParse(lastCheck.data).data
    : undefined;
  const skeleton = skeletonOf(
    // A repository not shown to be theirs fills slots for its own people only.
    options.privateSources ? sources : sources.filter((s) => !s.proof),
    [...(options.history ?? []), ...events],
  );
  const isLive = (event: RecordEvent) => laneOf(event, sourceOf) === "live";
  const isProgress = (event: RecordEvent) =>
    asMeasureEvent(event, sourceOf).length > 0;
  const readings: ProjectReadings = {
    from: new Date((first + 0.5) * DAY_MS).toISOString().slice(0, 10),
    measures,
    connected,
    square: !squares.length
      ? undefined
      : squares.length === sellers.length
        ? "only"
        : "beside",
    lanes,
    sourceDays,
    reached,
    weekEvents,
    lastEvidenceAt,
    sinceEvidence,
    quiet: sinceEvidence === null || sinceEvidence >= QUIET_DAYS,
    focus:
      focusLine({
        backBurner,
        connected,
        measures,
        lastEvidenceAt,
        sinceEvidence,
        failedCheck:
          check?.result === "fail" && !check.simulated ? check.name : null,
      }) +
      (reported.events > 0
        ? " Some of that was reported by your agent, not read by Buffalo Projects."
        : ""),
    reported,
    agentHelp: agentHelp(sourced, now),
    checkedAt: [...(options.readAt ?? [])].sort().at(-1) ?? null,
    backBurner,
    skeleton,
    reports: measureReports(
      connected,
      skeleton,
      lanes.live.some((n) => n > 0),
    ),
    evidence: evidenceOf(sourced, counted, {
      days: MEASURE_DAYS,
      dayOf: (event) => buffaloDayNumber(Date.parse(event.at)) - first,
      isLive,
      isProgress,
      countOf: (event) => ordersIn(event) ?? 1,
    }),
    // Filled for whoever asks, by `answer`.
    arrived: null,
    presence: null,
    health: healthOverWeeks(
      counted,
      sourced,
      (options.history ?? []).filter(bySource),
      now,
    ),
  };
  const presenceFloor = now.getTime() - PRESENCE_MINUTES * MINUTE_MS;
  return {
    readings,
    arrivals: arrivalsOf(sourced, { isLive, isProgress }),
    arrivalsAfter: null,
    focuses: options.privateSources
      ? events.filter(
          (event) =>
            event.kind === "focus" &&
            event.actor.kind === "agent" &&
            Date.parse(event.recordedAt) >= presenceFloor,
        )
      : [],
  };
}

/** What was kept, when it still answers this caller now; null: read it all again. */
function stillGood(
  entry: KeptEntry | null,
  status: ProjectStatus,
  now: Date,
  since: string | null,
): FoldedReadings | null {
  if (
    !entry ||
    entry.version !== READINGS_VERSION ||
    entry.day !== calendarDay(now) ||
    entry.status !== status ||
    now.getTime() - entry.asOf >= KEPT_FOR_MS ||
    now.getTime() < entry.from ||
    (entry.until !== null && now.getTime() >= entry.until)
  ) {
    return null;
  }
  // SAFETY: only keepReadings writes it, from FoldedReadings, under this version.
  const folded = JSON.parse(entry.body) as FoldedReadings;
  return since && folded.arrivalsAfter && since < folded.arrivalsAfter
    ? null
    : folded;
}

/** The newest arrivals only, so a busy project's kept readings stay small. */
function trimmed(folded: FoldedReadings): FoldedReadings {
  const cut = folded.arrivals.length - KEPT_ARRIVALS;
  return cut > 0
    ? {
        ...folded,
        arrivals: folded.arrivals.slice(cut),
        arrivalsAfter: folded.arrivals[cut - 1]!.at,
      }
    : folded;
}

/**
 * A project's readings, for anyone who may read the project. Pass
 * `privateSources` only where the reader is the project's own people or their
 * agents, never for something shown to others.
 */
export async function readProjectReadings(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
  options: {
    readonly privateSources?: boolean;
    readonly since?: string | null;
  } = {},
): Promise<ProjectReadings> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  return readReadingsAfterCheck(db, project, now, options);
}

/**
 * The readings themselves, with no check of who asks. Only for a caller that
 * has already decided the asker may read them: readProjectReadings above, and
 * a Team's table for a project its owners put in the team (teamLinksStore.ts).
 */
export async function readReadingsAfterCheck(
  db: Firestore,
  project: {
    readonly id: string;
    readonly status: ProjectStatus;
    /** The owners' notes, for the funding count; only with privateSources. */
    readonly brief?: RecordProject["brief"];
  },
  now: Date,
  options: {
    readonly privateSources?: boolean;
    readonly since?: string | null;
  } = {},
): Promise<ProjectReadings> {
  const audience: ReadingsAudience = options.privateSources ? "own" : "shown";
  const since = options.since ?? null;
  const day = calendarDay(now);
  const asked = {
    since,
    // Never kept: it moves with the funding list and the owners' notes.
    funding:
      options.privateSources && project.brief
        ? fundingCountOf(project.brief, day)
        : null,
  };
  const seen = await keptReadings(db, project.id, audience);
  const kept = stillGood(seen.entry, project.status, now, since);
  if (kept) {
    return answer(kept, now, asked);
  }
  const base = projectRef(db, project.id);
  // From the start of a day, so what is read holds still until the next one.
  const oldest = new Date(
    (buffaloDayNumber(now.getTime()) - MEASURE_DAYS - 1) * DAY_MS,
  ).toISOString();
  const window = base
    .collection(RECORD_COLLECTIONS.events)
    .where("at", ">=", oldest)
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
  // A slot filled before the twelve weeks stays filled: a sample of each
  // kind of evidence a slot reads, from any time.
  const readHistory = () =>
    Promise.all(
      SKELETON_KINDS.map((kind) =>
        base
          .collection(RECORD_COLLECTIONS.events)
          .where("kind", "==", kind)
          .limit(HISTORY_PER_KIND)
          .get(),
      ),
    ).then((snaps) => snaps.flatMap((snap) => snap.docs));
  const [sources, eventDocs, historyDocs, facts] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    readWindow(),
    readHistory(),
    readProjectFacts(db, project.id),
  ]);
  const parseEvents = (docs: typeof eventDocs) =>
    docs.flatMap((doc) => {
      const event = readStoredEvent(doc.data());
      return event ? [event] : [];
    });
  const events = parseEvents(eventDocs);
  const history = parseEvents(historyDocs);
  const folded = foldReadings(
    sources.docs.flatMap((doc) => {
      const parsed = recordSourceSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data] : [];
    }),
    events,
    now,
    {
      status: project.status,
      history,
      privateSources: options.privateSources ?? false,
      readAt: facts.map((fact) => fact.readAt),
    },
  );
  // An event dated later today counts once its time comes, so the readings
  // hold only between the dates on either side of now.
  let from = 0;
  let until: number | null = null;
  for (const event of [...events, ...history]) {
    const at = Date.parse(event.at);
    if (at <= now.getTime()) {
      from = Math.max(from, at);
    } else {
      until = Math.min(until ?? at, at);
    }
  }
  await keepReadings(db, project.id, audience, seen, {
    version: READINGS_VERSION,
    day,
    status: project.status,
    from,
    until,
    asOf: now.getTime(),
    body: JSON.stringify(trimmed(folded)),
  });
  return answer(folded, now, asked);
}
