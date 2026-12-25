import {
  recordEventSchema,
  recordSourceSchema,
  recordStageSchema,
  sourceKindSchema,
  type RecordProject,
} from "@buffalo/schema";
import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { trendDaySchema, trendSchema } from "./contracts";
import {
  foldFacts,
  stateAt,
  storedTrendDay,
  trendWith,
  type FoldedFacts,
  type ProjectState,
  type TrendDay,
} from "./core";
import { listCardOf, type ListCard } from "./listCard";
import {
  keptPicture,
  PICTURE_FIELDS,
  readingsRef,
  recordMark,
} from "./readingsCache";

/*
 * A project's state, folded from its sources and events, and the copy kept
 * of it so a list of projects doesn't fold each one again.
 *
 * What is kept is only what was recorded (`FoldedFacts`), under the mark every
 * write to the project's events or sources replaces (readingsCache.ts). It
 * holds until that mark moves. What time alone changes (quiet, which agents
 * are on it, the activity strip, today's trend line) is worked out per read.
 */

/**
 * Bump when foldFacts, listCardOf or CurrentFold changes meaning or shape, so what was kept
 * before a deploy refolds. foldStore.test.ts fails when they changed and this didn't.
 */
export const FOLD_VERSION = 13;

const RECENT_EVENTS = 200;

export const stateDoc = (
  db: Firestore,
  projectId: string,
  id: "current" | "trend",
) => projectRef(db, projectId).collection(RECORD_COLLECTIONS.state).doc(id);

export interface CurrentState {
  readonly state: ProjectState;
  readonly trend: readonly TrendDay[];
  readonly card: ListCard;
  /** What its source facts last showed as its picture, read before any of this. */
  readonly factsPicture: ReturnType<typeof keptPicture>;
}

/** What is kept of one fold. */
interface CurrentFold {
  readonly facts: FoldedFacts;
  /** What its own people's list of projects shows of it. */
  readonly card: ListCard;
  readonly trend: readonly TrendDay[];
  /** The UTC day the trend and `newest` were last brought up to date. */
  readonly day: string;
  /** When the newest event it read was recorded. */
  readonly newest: string | null;
}

const factsSchema: z.ZodType<FoldedFacts> = z.object({
  stage: recordStageSchema,
  publicStage: recordStageSchema,
  lastMovementAt: z.string().nullable(),
  measures: z.array(
    z.object({
      name: z.string(),
      value: z.number(),
      unit: z.string(),
      target: z.number().nullable(),
      at: z.string(),
    }),
  ),
  failingChecks: z.array(
    z.object({
      name: z.string(),
      at: z.string(),
      sourceId: z.string().nullable(),
    }),
  ),
  checks: z.array(
    z.object({
      name: z.string(),
      result: z.enum(["pass", "warn", "fail"]),
      simulated: z.boolean(),
      title: z.string(),
      at: z.string(),
    }),
  ),
  sources: z.array(z.object({ kind: sourceKindSchema, label: z.string() })),
  days: z.array(z.tuple([z.number(), z.number()])),
  seen: z.array(
    z.object({
      keyId: z.string(),
      label: z.string(),
      holderId: z.string(),
      at: z.string(),
      until: z.string().nullable(),
    }),
  ),
});
const cardSchema: z.ZodType<ListCard> = z.object({
  stage: recordStageSchema,
  lastSourcedAt: z.string().nullable(),
  picture: z.string().nullable(),
  sources: z.array(
    recordSourceSchema.pick({
      id: true,
      projectId: true,
      kind: true,
      key: true,
      label: true,
      url: true,
      proof: true,
    }),
  ),
  here: z.array(
    z.object({ keyId: z.string(), did: z.string(), at: z.string() }),
  ),
});
const foldSchema: z.ZodType<CurrentFold> = z.object({
  facts: factsSchema,
  card: cardSchema,
  trend: z.array(trendDaySchema),
  day: z.string(),
  newest: z.string().nullable(),
});

/** What was kept; null when it can't be read, and the project folds again. */
function readFold(body: string): CurrentFold | null {
  try {
    return foldSchema.safeParse(JSON.parse(body)).data ?? null;
  } catch {
    return null;
  }
}

/**
 * Write one of a project's kept documents, unless the project is gone. A
 * deletion clears them once more after the project itself (projectTreeStore.ts),
 * so a read still running leaves nothing behind.
 */
async function setWhileThere(
  db: Firestore,
  projectId: string,
  ref: DocumentReference,
  data:
    | ReturnType<typeof stored>
    | { days: ReturnType<typeof storedTrendDay>[] },
): Promise<void> {
  await db.runTransaction(async (tx) => {
    if ((await tx.get(projectRef(db, projectId))).exists) {
      tx.set(ref, data);
    }
  });
}

const utcDay = (now: Date) => now.toISOString().slice(0, 10);

async function readParts(db: Firestore, project: RecordProject) {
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
  // One that can't be read is left out rather than failing every project
  // listed with it. What is left is answered and never kept: it may be a kind
  // only a newer server knows, and that server has to read it.
  let whole = true;
  const readable = <T>(
    docs: readonly DocumentSnapshot[],
    schema: z.ZodType<T>,
  ): T[] =>
    docs.flatMap((d) => {
      const { data } = schema.safeParse(d.data());
      whole &&= data !== undefined;
      return data === undefined ? [] : [data];
    });
  const parsedSources = readable(sources.docs, recordSourceSchema);
  const recentEvents = readable(recent.docs, recordEventSchema);
  const recentIds = new Set(recentEvents.map((e) => e.id));
  const events = [
    ...recentEvents,
    ...readable(latest.docs, recordEventSchema).filter(
      (e) => !recentIds.has(e.id),
    ),
  ];
  return {
    sources: parsedSources,
    recent: recentEvents,
    facts: foldFacts({ sources: parsedSources, events }),
    card: listCardOf({ sources: parsedSources, recent: recentEvents, events }),
    whole,
  };
}

/* Trends: one line per day per project, kept beside the cached state. */

const sameDay = (a: TrendDay | undefined, b: TrendDay | undefined) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Every recorded day with today's line; null when they couldn't be read or written. */
async function rememberDay(
  db: Firestore,
  projectId: string,
  state: ProjectState,
  now: Date,
): Promise<TrendDay[] | null> {
  const ref = stateDoc(db, projectId, "trend");
  try {
    const before = trendSchema.parse((await ref.get()).get("days"));
    const days = trendWith(before, state, now);
    // Written only when today's line moved, so a screen polling doesn't write.
    if (!sameDay(days.at(-1), before.at(-1))) {
      await setWhileThere(db, projectId, ref, {
        days: days.map(storedTrendDay),
      });
    }
    return days;
  } catch {
    return null;
  }
}

/** The mark to keep a fold under. Read it before `foldNow`, never after. */
export async function readRecordMark(
  db: Firestore,
  projectId: string,
): Promise<string | null> {
  const [snap] = await db.getAll(readingsRef(db, projectId), {
    fieldMask: ["mark"],
  });
  return recordMark(snap);
}

/** Its state folded now, with every recorded day, oldest first, and what to keep of it. */
export async function foldNow(
  db: Firestore,
  project: RecordProject,
  now: Date,
) {
  const { facts, card, sources, recent, whole } = await readParts(db, project);
  const state = stateAt(facts, project, now);
  const trend = await rememberDay(db, project.id, state, now);
  // Without its days it is answered but not kept, so the next read has them.
  const fold: CurrentFold | null =
    whole && trend
      ? {
          facts,
          card,
          trend,
          day: utcDay(now),
          newest: recent[0]?.recordedAt ?? null,
        }
      : null;
  return { parts: { sources, recent, state, trend: trend ?? [] }, card, fold };
}

/** JSON, so each day and count isn't a stored, indexed field. */
const stored = (fold: CurrentFold, mark: string | null) => ({
  fold: FOLD_VERSION,
  mark,
  body: JSON.stringify(fold),
});

/** Keep a fold for `currentStates`. Never throws: the next read folds again. */
export async function keepFold(
  db: Firestore,
  projectId: string,
  fold: CurrentFold | null,
  mark: string | null,
): Promise<void> {
  if (fold) {
    await setWhileThere(
      db,
      projectId,
      stateDoc(db, projectId, "current"),
      stored(fold, mark),
    ).catch(() => undefined);
  }
}

interface Kept {
  readonly project: RecordProject;
  readonly mark: string | null;
  readonly fold: CurrentFold;
}

/** `work` on each, so many at once. */
export async function eachOf<T>(
  items: readonly T[],
  atOnce: number,
  work: (item: T) => Promise<void>,
): Promise<void> {
  const queue = [...items];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      await work(item);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(atOnce, items.length) }, worker),
  );
}

/** A fold reads hundreds of documents; asking for the newest event reads one. */
const FOLDS_AT_ONCE = 16;
export const LOOKS_AT_ONCE = 50;

/** Two documents a project, well inside what one commit may hold. */
const DAYS_PER_COMMIT = 100;

/**
 * Bring kept folds into a new day: each gets today's trend line, and any whose
 * newest event is not the one it read is left out, to be folded again. That
 * catches a write that skipped the mark (a server from before it, or a new
 * write path that forgets), so no kept state outlives the day it went wrong.
 */
async function intoToday(
  db: Firestore,
  kept: readonly Kept[],
  now: Date,
): Promise<Kept[]> {
  const current: Kept[] = [];
  await eachOf(kept, LOOKS_AT_ONCE, async (item) => {
    const newest = await projectRef(db, item.project.id)
      .collection(RECORD_COLLECTIONS.events)
      .orderBy("recordedAt", "desc")
      .limit(1)
      .select("recordedAt")
      .get();
    if ((newest.docs[0]?.get("recordedAt") ?? null) === item.fold.newest) {
      current.push(item);
    }
  });
  const rolled: Kept[] = [];
  for (let i = 0; i < current.length; i += DAYS_PER_COMMIT) {
    const chunk = current.slice(i, i + DAYS_PER_COMMIT);
    const trends = await db.getAll(
      ...chunk.map(({ project }) => stateDoc(db, project.id, "trend")),
    );
    const batch = db.batch();
    chunk.forEach(({ project, mark, fold }, index) => {
      const before = trendSchema.parse(trends[index]?.get("days"));
      const trend = trendWith(before, stateAt(fold.facts, project, now), now);
      const next = { ...fold, trend, day: utcDay(now) };
      // An update fails, and the whole commit with it, once a deletion took one.
      batch.update(stateDoc(db, project.id, "current"), stored(next, mark));
      if (!sameDay(trend.at(-1), before.at(-1))) {
        batch.set(stateDoc(db, project.id, "trend"), {
          days: trend.map(storedTrendDay),
        });
      }
      rolled.push({ project, mark, fold: next });
    });
    await batch.commit().catch(() => undefined);
  }
  return rolled;
}

/**
 * The state of each project in a list, by id. A kept fold is good until
 * something is recorded, so when nothing was this is one batched read.
 */
export async function currentStates(
  db: Firestore,
  projects: readonly RecordProject[],
  now: Date,
): Promise<Map<string, CurrentState>> {
  const states = new Map<string, CurrentState>();
  if (projects.length === 0) {
    return states;
  }
  const snaps = await db.getAll(
    ...projects.flatMap(({ id }) => [
      stateDoc(db, id, "current"),
      readingsRef(db, id),
    ]),
    { fieldMask: ["fold", "body", ...PICTURE_FIELDS] },
  );
  const today: Kept[] = [];
  const earlier: Kept[] = [];
  const marks = new Map<string, string | null>();
  const pictures = new Map<string, ReturnType<typeof keptPicture>>();
  projects.forEach((project, index) => {
    const current = snaps[index * 2];
    const mark = recordMark(snaps[index * 2 + 1]);
    marks.set(project.id, mark);
    pictures.set(project.id, keptPicture(snaps[index * 2 + 1]));
    const fold =
      current?.get("fold") === FOLD_VERSION && recordMark(current) === mark
        ? readFold(String(current.get("body")))
        : null;
    if (fold) {
      (fold.day === utcDay(now) ? today : earlier).push({
        project,
        mark,
        fold,
      });
    }
  });
  for (const { project, fold } of [
    ...today,
    ...(await intoToday(db, earlier, now)),
  ]) {
    states.set(project.id, {
      state: stateAt(fold.facts, project, now),
      trend: fold.trend,
      card: fold.card,
      factsPicture: pictures.get(project.id)!,
    });
  }
  // Kept beside the folds still to do, so no write holds up the next read.
  const keeping: Promise<void>[] = [];
  await eachOf(
    projects.filter(({ id }) => !states.has(id)),
    FOLDS_AT_ONCE,
    async (project) => {
      const { parts, card, fold } = await foldNow(db, project, now);
      keeping.push(
        keepFold(db, project.id, fold, marks.get(project.id) ?? null),
      );
      states.set(project.id, {
        ...parts,
        card,
        factsPicture: pictures.get(project.id)!,
      });
    },
  );
  await Promise.all(keeping);
  return states;
}
