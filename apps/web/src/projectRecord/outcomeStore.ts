import {
  FANOUT_QUESTION_SKILL,
  recordEventSchema,
  recordLoopSchema,
  recordOutcomeSchema,
  recordProjectSchema,
  recordRunSchema,
  recordStageSchema,
  type FanoutInput,
  type FanoutRow,
  type OutcomeQuery,
  type PooledOutcome,
  type RecordEvent,
  type RecordLoop,
  type RecordOutcome,
  type RecordProject,
  type RecordRun,
} from "@buffalo/schema";
import type {
  Firestore,
  QueryDocumentSnapshot,
} from "firebase-admin/firestore";

import { trendSchema } from "./contracts";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import { fanoutRows, type FanoutProject } from "./fanout";
import {
  outcomeOf,
  poolOf,
  readNewestFirst,
  sameOutcome,
  shipsFrom,
  shipsInCoverage,
} from "./outcomes";
import { child, createRun, projectRef, RECORD_COLLECTIONS } from "./store";

/**
 * Storage for fan-out (one call across many projects, read back as one table)
 * and outcomes (what moved after each ship). Built on store.ts's helpers; it
 * writes only recordOutcomes and a freshness mark in each project's state.
 */

const DAY = 86_400_000;
/** How far back ships are looked for. */
const SHIP_DAYS = 90;
/** Outcomes are recomputed at most this often per project. */
const OUTCOMES_FRESH_MS = 60 * 60_000;
/** Projects refreshed in one read, so one call stays bounded. */
const REFRESH_PER_READ = 25;
/** Events read per project per refresh, newest first: 6 pages of 1000. */
const EVENT_PAGE = 1000;
const EVENT_PAGES = 6;

/* Fan-out */

/** Send one skill or question to every project in a target, through a run. */
export async function startFanout(
  db: Firestore,
  grant: ActorGrant,
  input: FanoutInput,
  now: Date,
): Promise<RecordRun> {
  const runner =
    input.runner ??
    (grant.actor.kind === "agent"
      ? { holderId: grant.actor.holderId, label: grant.actor.label }
      : null);
  if (!runner) {
    throw new RecordRuleBroken("invalid", "Say which agent runs it");
  }
  return createRun(
    db,
    grant,
    {
      skill: input.skill ?? FANOUT_QUESTION_SKILL,
      runner,
      target: input.target,
      every: null,
      clientId: input.clientId,
      ask: input.question,
    },
    now,
  );
}

function reachable(grant: ActorGrant, project: RecordProject): boolean {
  try {
    authorize(grant, project, "read");
    return true;
  } catch {
    return false;
  }
}

/** One run as one table, failures first; only projects the caller can read. */
export async function readFanout(
  db: Firestore,
  grant: ActorGrant,
  runId: string,
  now: Date,
): Promise<{ readonly run: RecordRun; readonly rows: FanoutRow[] }> {
  const snap = await db.collection(RECORD_COLLECTIONS.runs).doc(runId).get();
  const run = snap.exists ? recordRunSchema.parse(snap.data()) : null;
  if (!run || !run.memberIds.includes(grant.principalId)) {
    throw new RecordRuleBroken("not-found", "That run is unavailable");
  }
  const entries = Object.entries(run.items);
  const projectSnaps = entries.length
    ? await db.getAll(...entries.map(([id]) => projectRef(db, id)))
    : [];
  const projects = new Map<string, FanoutProject>();
  for (const projectSnap of projectSnaps) {
    const project = recordProjectSchema.safeParse(projectSnap.data()).data;
    if (project && reachable(grant, project)) {
      projects.set(project.id, { id: project.id, name: project.name });
    }
  }
  const visible = entries.filter(([id]) => projects.has(id));
  const loopRefs = visible.flatMap(([projectId, item]) =>
    "loopId" in item
      ? [child(db, projectId, RECORD_COLLECTIONS.loops, item.loopId)]
      : [],
  );
  const loopSnaps = loopRefs.length ? await db.getAll(...loopRefs) : [];
  const loops = new Map<string, RecordLoop>(
    loopSnaps.flatMap((loopSnap) =>
      loopSnap.exists
        ? [[loopSnap.id, recordLoopSchema.parse(loopSnap.data())] as const]
        : [],
    ),
  );
  const checks = new Map<string, RecordEvent[]>();
  await Promise.all(
    visible.map(async ([projectId, item]) => {
      if (!("loopId" in item)) {
        return;
      }
      const loop = loops.get(item.loopId);
      const base = projectRef(db, projectId);
      const [latest, evidence] = await Promise.all([
        // The newest check per name lives in `latest`: one equality read.
        base
          .collection(RECORD_COLLECTIONS.latest)
          .where("kind", "==", "check")
          .limit(200)
          .get(),
        loop?.evidence.length
          ? db.getAll(
              ...loop.evidence.map((id) =>
                child(db, projectId, RECORD_COLLECTIONS.events, id),
              ),
            )
          : Promise.resolve([]),
      ]);
      checks.set(projectId, [
        ...evidence.flatMap((eventSnap) => {
          const event = recordEventSchema.safeParse(eventSnap.data()).data;
          return event ? [event] : [];
        }),
        ...latest.docs.flatMap((doc) => {
          const event = recordEventSchema.safeParse(doc.data()).data;
          return event ? [event] : [];
        }),
      ]);
    }),
  );
  return { run, rows: fanoutRows({ run, projects, loops, checks, now }) };
}

/* Outcomes */

async function stageOf(db: Firestore, projectId: string) {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.state)
    .doc("current")
    .get();
  return recordStageSchema.catch("idea").parse(snap.get("state.stage"));
}

/** Recompute one project's outcomes when they're older than an hour; writes only what changed. */
export async function refreshOutcomes(
  db: Firestore,
  project: RecordProject,
  now: Date,
  force = false,
): Promise<void> {
  const base = projectRef(db, project.id);
  const mark = base.collection(RECORD_COLLECTIONS.state).doc("outcomes");
  const marked = await mark.get();
  const at = marked.exists ? Date.parse(String(marked.get("computedAt"))) : 0;
  if (!force && now.getTime() - at < OUTCOMES_FRESH_MS) {
    return;
  }
  const since = new Date(now.getTime() - (SHIP_DAYS + 14) * DAY).toISOString();
  const eventsRef = base.collection(RECORD_COLLECTIONS.events);
  const [read, trendSnap, stage, existingSnap] = await Promise.all([
    // Newest first, so a busy project keeps the readings after its recent
    // ships; whatever the budget cuts off is old, and reported as such.
    readNewestFirst<RecordEvent, QueryDocumentSnapshot>(
      async (after, size) => {
        let query = eventsRef
          .where("at", ">=", since)
          .orderBy("at", "desc")
          .limit(size);
        if (after) {
          query = query.startAfter(after);
        }
        const snap = await query.get();
        return {
          events: snap.docs.flatMap((doc) => {
            const event = recordEventSchema.safeParse(doc.data()).data;
            return event ? [event] : [];
          }),
          // A short page is the last one.
          cursor: snap.docs.length < size ? null : (snap.docs.at(-1) ?? null),
        };
      },
      { pageSize: EVENT_PAGE, maxPages: EVENT_PAGES },
    ),
    base.collection(RECORD_COLLECTIONS.state).doc("trend").get(),
    stageOf(db, project.id),
    db
      .collection(RECORD_COLLECTIONS.outcomes)
      .where("projectId", "==", project.id)
      .limit(500)
      .get(),
  ]);
  const events = [...read.events].sort((a, b) => a.at.localeCompare(b.at));
  const closedIds = [
    ...new Set(
      events
        .filter((e) => e.kind === "loop" && e.title.startsWith("Closed (done)"))
        .flatMap((e) => (e.loopId ? [e.loopId] : [])),
    ),
  ];
  const loopSnaps = closedIds.length
    ? await db.getAll(
        ...closedIds.map((id) =>
          child(db, project.id, RECORD_COLLECTIONS.loops, id),
        ),
      )
    : [];
  const closed = loopSnaps.flatMap((loopSnap) => {
    const loop = recordLoopSchema.safeParse(loopSnap.data()).data;
    return loop ? [loop] : [];
  });
  const shipSince = now.getTime() - SHIP_DAYS * DAY;
  const ships = shipsInCoverage(
    shipsFrom(events, closed).filter(
      (ship) => Date.parse(ship.at) >= shipSince,
    ),
    read.coveredFrom,
  );
  const trend = trendSchema.parse(trendSnap.get("days"));
  const existing = new Map(
    existingSnap.docs.flatMap((doc) => {
      const outcome = recordOutcomeSchema.safeParse(doc.data()).data;
      return outcome ? [[outcome.id, outcome] as const] : [];
    }),
  );
  const batch = db.batch();
  let writes = 0;
  for (const ship of ships) {
    const held = existing.get(`${project.id}_${ship.eventId}`);
    // Every ship whose whole window was read is recomputed, settled or not,
    // so one frozen from half its readings heals; unchanged ones aren't
    // written. A settled ship keeps the stage it shipped at.
    const outcome = recordOutcomeSchema.parse(
      outcomeOf({
        project,
        stage: held?.settled ? held.stage : stage,
        ship,
        events,
        trend,
        now,
      }),
    );
    if (!held || !sameOutcome(held, outcome)) {
      batch.set(
        db.collection(RECORD_COLLECTIONS.outcomes).doc(outcome.id),
        outcome,
      );
      writes += 1;
    }
  }
  // Owners who stop sharing take their ships out of the pool at once.
  for (const held of existing.values()) {
    if (held.shared && !project.shareOutcomes) {
      batch.update(db.collection(RECORD_COLLECTIONS.outcomes).doc(held.id), {
        shared: false,
      });
      writes += 1;
    }
  }
  batch.set(mark, { computedAt: now.toISOString(), written: writes });
  await batch.commit();
}

/** What moved after ships across the caller's projects, biggest moves first. */
export async function readOutcomes(
  db: Firestore,
  grant: ActorGrant,
  query: OutcomeQuery,
  now: Date,
): Promise<RecordOutcome[]> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(500)
    .get();
  const projects = snap.docs
    .flatMap((doc) => {
      const project = recordProjectSchema.safeParse(doc.data()).data;
      return project ? [project] : [];
    })
    .filter((project) => reachable(grant, project))
    .filter((project) => !query.projectId || project.id === query.projectId)
    .filter((project) => !query.group || project.groups.includes(query.group));
  if (query.projectId && projects.length === 0) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  await Promise.all(
    projects
      .slice(0, REFRESH_PER_READ)
      .map((project) =>
        refreshOutcomes(db, project, now).catch(() => undefined),
      ),
  );
  const ids = new Set(projects.map((p) => p.id));
  const outcomesSnap = query.projectId
    ? await db
        .collection(RECORD_COLLECTIONS.outcomes)
        .where("projectId", "==", query.projectId)
        .limit(500)
        .get()
    : await db
        .collection(RECORD_COLLECTIONS.outcomes)
        .where("memberIds", "array-contains", grant.principalId)
        .limit(2000)
        .get();
  const measure = query.measure?.toLowerCase();
  return outcomesSnap.docs
    .flatMap((doc) => {
      const outcome = recordOutcomeSchema.safeParse(doc.data()).data;
      return outcome ? [outcome] : [];
    })
    .filter((outcome) => ids.has(outcome.projectId))
    .filter((outcome) => !query.stage || outcome.stage === query.stage)
    .filter(
      (outcome) =>
        !measure ||
        outcome.measures.some(
          (m) => m.delta !== null && m.name.toLowerCase().includes(measure),
        ),
    )
    .sort((a, b) => b.size - a.size || b.ship.at.localeCompare(a.ship.at))
    .slice(0, query.limit);
}

/** The anonymous pool, closed until Jacob sets the gate. */
export function sharedOutcomesOpen(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env["PROJECT_RECORD_SHARED_OUTCOMES"] === "true";
}

/**
 * What moved for other builders' projects, pooled: only to someone who shares
 * their own, only from projects whose owners still share, never counting the
 * reader's own projects, and only lines enough ships from enough other
 * projects make (see poolOf).
 */
export async function readSharedOutcomes(
  db: Firestore,
  grant: ActorGrant,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{
  readonly open: boolean;
  readonly sharing: boolean;
  readonly lines: readonly PooledOutcome[];
}> {
  if (!sharedOutcomesOpen(env)) {
    return { open: false, sharing: false, lines: [] };
  }
  const mine = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(500)
    .get();
  const own = mine.docs.flatMap((doc) => {
    const project = recordProjectSchema.safeParse(doc.data()).data;
    return project ? [project] : [];
  });
  const sharing = own.some((project) => project.shareOutcomes);
  if (!sharing) {
    return { open: true, sharing: false, lines: [] };
  }
  const pooled = await db
    .collection(RECORD_COLLECTIONS.outcomes)
    .where("shared", "==", true)
    .where("settled", "==", true)
    .limit(2000)
    .get();
  const outcomes = pooled.docs.flatMap((doc) => {
    const outcome = recordOutcomeSchema.safeParse(doc.data()).data;
    return outcome ? [outcome] : [];
  });
  // The copy can lag an owner's change: ask each project as it stands now.
  const projectIds = [...new Set(outcomes.map((o) => o.projectId))];
  const still = new Set<string>();
  for (let i = 0; i < projectIds.length; i += 100) {
    const snaps = await db.getAll(
      ...projectIds.slice(i, i + 100).map((id) => projectRef(db, id)),
    );
    for (const snap of snaps) {
      const project = recordProjectSchema.safeParse(snap.data()).data;
      if (project?.shareOutcomes && project.status !== "archived") {
        still.add(project.id);
      }
    }
  }
  return {
    open: true,
    sharing: true,
    // The reader's own projects never count toward what they read.
    lines: poolOf(
      outcomes.filter((o) => still.has(o.projectId)),
      {
        projectIds: new Set(
          mine.docs.map((doc) => doc.id).concat(own.map((p) => p.id)),
        ),
        principalId: grant.principalId,
      },
    ),
  };
}
