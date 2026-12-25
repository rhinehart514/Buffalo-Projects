import {
  recordEventSchema,
  recordSourceSchema,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { trendSchema } from "./contracts";
import {
  foldState,
  storedTrendDay,
  trendWith,
  type ProjectState,
  type TrendDay,
} from "./core";

/*
 * A project's state, folded from its sources and events, and the copy kept
 * of it so a list of projects doesn't fold each one again.
 */

const STATE_FRESH_MS = 5 * 60_000;

/** Bump when foldState changes meaning, so cached states from before a deploy refold. */
const FOLD_VERSION = 11;

const RECENT_EVENTS = 200;

async function readParts(db: Firestore, project: RecordProject, now: Date) {
  const base = projectRef(db, project.id);
  const [sources, recent, latest] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    base
      .collection(RECORD_COLLECTIONS.events)
      .orderBy("recordedAt", "desc")
      .limit(RECENT_EVENTS)
      .get(),
    base.collection(RECORD_COLLECTIONS.latest).limit(500).get(),
  ]);
  const parsedSources = sources.docs.map((d) =>
    recordSourceSchema.parse(d.data()),
  );
  const recentEvents = recent.docs.map((d) =>
    recordEventSchema.parse(d.data()),
  );
  const recentIds = new Set(recentEvents.map((e) => e.id));
  const latestEvents = latest.docs
    .map((d) => recordEventSchema.parse(d.data()))
    .filter((e) => !recentIds.has(e.id));
  const state = foldState({
    project,
    sources: parsedSources,
    events: [...recentEvents, ...latestEvents],
    now,
  });
  return { sources: parsedSources, recent: recentEvents, state };
}

/* Trends: one line per day per project, kept beside the cached state. */

async function rememberDay(
  db: Firestore,
  projectId: string,
  state: ProjectState,
  now: Date,
): Promise<TrendDay[]> {
  const ref = projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.state)
    .doc("trend");
  try {
    const before = trendSchema.parse((await ref.get()).get("days"));
    const days = trendWith(before, state, now);
    // Written only when today's line moved, so a screen polling doesn't write.
    if (JSON.stringify(days.at(-1)) !== JSON.stringify(before.at(-1))) {
      await ref.set({ days: days.map(storedTrendDay) });
    }
    return days;
  } catch {
    return [];
  }
}

/** Its state folded now, with every recorded day, oldest first. */
export async function foldNow(
  db: Firestore,
  project: RecordProject,
  now: Date,
) {
  const parts = await readParts(db, project, now);
  return {
    ...parts,
    trend: await rememberDay(db, project.id, parts.state, now),
  };
}

const keptState = (db: Firestore, projectId: string) =>
  projectRef(db, projectId).collection(RECORD_COLLECTIONS.state).doc("current");

/** Keep a fold for `currentState`. Never throws: the next read folds again. */
export async function keepFold(
  db: Firestore,
  project: RecordProject,
  fold: CurrentState,
  now: Date,
): Promise<void> {
  await keptState(db, project.id)
    .set({
      state: fold.state,
      trend: fold.trend,
      foldedAt: now.toISOString(),
      revision: project.revision,
      fold: FOLD_VERSION,
    })
    .catch(() => undefined);
}

export interface CurrentState {
  readonly state: ProjectState;
  readonly trend: readonly TrendDay[];
}

/**
 * The state a list shows. A kept one is good until anything is recorded after
 * it was folded (every write appends an event), and for a few minutes at most,
 * since agents' cursors lapse and projects go quiet with time.
 */
export async function currentState(
  db: Firestore,
  project: RecordProject,
  now: Date,
): Promise<CurrentState> {
  const [cached, newest] = await Promise.all([
    keptState(db, project.id).get(),
    projectRef(db, project.id)
      .collection(RECORD_COLLECTIONS.events)
      .orderBy("recordedAt", "desc")
      .limit(1)
      .select("recordedAt")
      .get(),
  ]);
  const foldedAt = cached.exists ? String(cached.get("foldedAt")) : "";
  const lastWrite = newest.docs[0]
    ? String(newest.docs[0].get("recordedAt"))
    : "";
  const fresh =
    cached.exists &&
    Date.parse(foldedAt) > now.getTime() - STATE_FRESH_MS &&
    cached.get("revision") === project.revision &&
    cached.get("fold") === FOLD_VERSION &&
    lastWrite < foldedAt;
  const state = fresh ? (cached.get("state") as ProjectState) : null;
  if (state) {
    return { state, trend: trendSchema.parse(cached.get("trend")) };
  }
  const fold = await foldNow(db, project, now);
  await keepFold(db, project, fold, now);
  return fold;
}
