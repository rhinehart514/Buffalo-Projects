import "server-only";

import type { RecordProject } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  daysToAnswer,
  OTHERS_NEEDED,
  type scoutAnswerInputSchema,
  scoutAnswerSchema,
  type ScoutLook,
  scoutLookSchema,
  type ScoutOthers,
  type ScoutView,
} from "./contracts";
import { scoutOpenFor } from "./gate";
import { scoutNews, type ScoutNews } from "./news";
import { planOf, standingOpenings } from "./openings";

import type { Opening, Standing } from "@/openings/contracts";
import type { OpeningSources } from "@/openings/defineKind";
import { readOpeningSources } from "@/openings/sources";
import type { StepRule } from "@/openings/steps/contracts";
import type { Plan } from "@/plan/contracts";
import { planRules } from "@/plan/rules";
import {
  findProject,
  loadProject,
  RECORD_COLLECTIONS,
} from "@/projectRecord/collectionsStore";
import {
  authorize,
  RecordRuleBroken,
  sha256,
  type ActorGrant,
} from "@/projectRecord/core";
import { todayIso } from "@/time/buffaloDate";

/*
 * A project's scout as it is kept: what to look for, which names nobody, and
 * each person's own answers from whoever they asked. Everyone on the project
 * reads both. Neither is evidence: nothing here moves a Stage or a figure.
 */

/** Openings one read lists for each kind; `more` counts the rest. */
const LISTED = 60;
/** How long an answer may say it took: longer is a mistyped day. */
const LONGEST_DAYS = 730;

const storedLookSchema = z.object({
  projectId: z.string(),
  look: scoutLookSchema,
  updatedAt: z.string(),
});
const storedAnswerSchema = scoutAnswerSchema.omit({ mine: true }).extend({
  projectId: z.string(),
  uid: z.string(),
  updatedAt: z.string(),
});
export type StoredAnswer = z.infer<typeof storedAnswerSchema>;

const lookRef = (db: Firestore, projectId: string) =>
  db.collection(RECORD_COLLECTIONS.scouts).doc(projectId);
const answers = (db: Firestore) =>
  db.collection(RECORD_COLLECTIONS.scoutAnswers);
const answerRef = (
  db: Firestore,
  projectId: string,
  uid: string,
  key: string,
) =>
  answers(db).doc(sha256(JSON.stringify([projectId, uid, key])).slice(0, 40));

function requireScout(grant: ActorGrant): void {
  if (!scoutOpenFor(grant.principalId)) {
    throw new RecordRuleBroken("not-found", "Not found");
  }
}

async function lookOf(
  db: Firestore,
  projectId: string,
): Promise<ScoutLook | null> {
  const stored = storedLookSchema.safeParse(
    (await lookRef(db, projectId).get()).data(),
  );
  return stored.success ? stored.data.look : null;
}

/** What fits today, read from the lists every page reads. */
async function openingsOf(
  project: RecordProject,
  look: ScoutLook,
  now: Date,
  sources?: OpeningSources,
): Promise<Standing[]> {
  return standingOpenings(
    project,
    look,
    todayIso(now),
    sources ?? (await readOpeningSources(now, look.kinds)),
  );
}

/** What fits today, and the plan with what came back counted in. */
async function openingsAndPlan(
  project: RecordProject,
  look: ScoutLook | null,
  kept: readonly StoredAnswer[],
  now: Date,
  rules: readonly StepRule[],
  named?: OpeningSources,
): Promise<{ standing: Standing[]; plan: Plan | null }> {
  if (!look) {
    return { standing: [], plan: null };
  }
  const sources = named ?? (await readOpeningSources(now, look.kinds));
  return {
    standing: await openingsOf(project, look, now, sources),
    plan: planOf(project, look, todayIso(now), kept, { rules, sources }),
  };
}

type About = Pick<Opening, "key" | "kind" | "title" | "organization">;

/** Everything on a plan someone can ask about, its next move included. */
const onPlan = (plan: Plan | null, rules: readonly StepRule[]): About[] =>
  plan
    ? [
        ...plan.places.map(({ opening }) => opening),
        ...rules
          .filter(
            ({ id }) =>
              plan.next?.key === `step:${id}` ||
              plan.ways.some(({ steps }) =>
                steps.some(({ key }) => key === `step:${id}`),
              ),
          )
          .map(({ id, title, organization }) => ({
            key: `step:${id}`,
            kind: "step" as const,
            title,
            organization,
          })),
      ]
    : [];

export async function answersOn(
  db: Firestore,
  projectId: string,
): Promise<StoredAnswer[]> {
  const snap = await answers(db).where("projectId", "==", projectId).get();
  return snap.docs
    .flatMap((doc) => storedAnswerSchema.safeParse(doc.data()).data ?? [])
    .sort((a, b) => b.askedOn.localeCompare(a.askedOn));
}

/** The middle value; the lower of the two middles for an even count. */
export function middleOf(values: readonly number[]): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? null;
}

/**
 * How long people who let us count theirs waited, for each opening that at
 * least OTHERS_NEEDED different people heard back from. Below that, nothing:
 * a small count could point at someone.
 */
async function othersOf(
  db: Firestore,
  keys: readonly string[],
): Promise<Record<string, ScoutOthers>> {
  const chunks = Array.from({ length: Math.ceil(keys.length / 30) }, (_, i) =>
    keys.slice(i * 30, (i + 1) * 30),
  );
  const shared = (
    await Promise.all(
      chunks.map((chunk) =>
        answers(db).where("key", "in", chunk).where("share", "==", true).get(),
      ),
    )
  ).flatMap((snap) =>
    snap.docs.flatMap(
      (doc) => storedAnswerSchema.safeParse(doc.data()).data ?? [],
    ),
  );
  const byKey = new Map<string, Map<string, StoredAnswer>>();
  for (const answer of shared) {
    if (answer.answeredOn) {
      // Someone who asked for two projects is still one person.
      const people = byKey.get(answer.key) ?? new Map<string, StoredAnswer>();
      people.set(answer.uid, answer);
      byKey.set(answer.key, people);
    }
  }
  return Object.fromEntries(
    [...byKey].flatMap(([key, people]) => {
      const all = [...people.values()];
      const middleDays = middleOf(
        all.flatMap((answer) => daysToAnswer(answer) ?? []),
      );
      return people.size >= OTHERS_NEEDED && middleDays !== null
        ? [
            [
              key,
              {
                people: people.size,
                yes: all.filter(({ said }) => said === "yes").length,
                middleDays,
              },
            ] as const,
          ]
        : [];
    }),
  );
}

async function listeningFor(
  db: Firestore,
  uid: string,
  projectId: string,
  now: Date,
): Promise<number> {
  const snap = await db
    .collection(RECORD_COLLECTIONS.eventCalls)
    .where("uid", "==", uid)
    .where("projectId", "==", projectId)
    .get();
  return snap.docs.filter(
    (doc) => String(doc.get("refreshBefore")) > now.toISOString(),
  ).length;
}

const mayRecord = (grant: ActorGrant, project: RecordProject): boolean => {
  try {
    authorize(grant, project, "record");
    return true;
  } catch {
    return false;
  }
};

export async function readScout(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
  sources?: OpeningSources,
  rules: readonly StepRule[] = planRules(),
): Promise<ScoutView> {
  requireScout(grant);
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const [look, kept, listening] = await Promise.all([
    lookOf(db, projectId),
    answersOn(db, projectId),
    listeningFor(db, grant.principalId, projectId, now),
  ]);
  const { standing, plan } = await openingsAndPlan(
    project,
    look,
    kept,
    now,
    rules,
    sources,
  );
  const counts = new Map<string, number>();
  const listed = standing.filter(({ kind }) => {
    const count = (counts.get(kind) ?? 0) + 1;
    counts.set(kind, count);
    return count <= LISTED;
  });
  const planned = [
    ...(plan?.ways.flatMap(({ steps }) => steps) ?? []),
    ...(plan?.places.map(({ opening }) => opening) ?? []),
  ];
  const keys = [
    ...new Set([...listed, ...kept, ...planned].map(({ key }) => key)),
  ];
  return {
    look,
    openings: listed.map(({ mark: _, ...opening }) => opening),
    more: standing.length - listed.length,
    answers: kept.map(({ uid, projectId: _, updatedAt: __, ...answer }) => ({
      ...answer,
      mine: uid === grant.principalId,
    })),
    plan,
    others: await othersOf(db, keys),
    listening,
    canChange: mayRecord(grant, project),
  };
}

/** Say what to look for, or change it. Anyone who can add to the project. */
export async function saveScoutLook(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  look: ScoutLook,
  now: Date,
): Promise<void> {
  requireScout(grant);
  await db.runTransaction(async (tx) => {
    authorize(grant, await loadProject(db, projectId, tx), "record");
    tx.set(lookRef(db, projectId), {
      projectId,
      look,
      updatedAt: now.toISOString(),
    });
  });
}

/** Stop looking. What came back from anyone they asked stays theirs to remove. */
export async function stopScout(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<void> {
  requireScout(grant);
  authorize(grant, await loadProject(db, projectId), "record");
  await lookRef(db, projectId).delete();
}

/**
 * Keep that someone asked, and what came back. It is on the scout's list, on
 * its plan or already theirs, so its name is ours and never typed.
 */
export async function saveScoutAnswer(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: z.output<typeof scoutAnswerInputSchema>,
  now: Date,
  sources?: OpeningSources,
  rules: readonly StepRule[] = planRules(),
): Promise<void> {
  requireScout(grant);
  if (input.share !== undefined && grant.scopes !== "person") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only your person says whether their answer counts for others, on the project's page",
    );
  }
  const today = todayIso(now);
  const days = daysToAnswer(input);
  if (
    input.askedOn > today ||
    (input.answeredOn ?? "") > today ||
    (days !== null && days > LONGEST_DAYS)
  ) {
    throw new RecordRuleBroken("invalid", "Check the days: one can’t be right");
  }
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  const look = await lookOf(db, projectId);
  const ref = answerRef(db, projectId, grant.principalId, input.key);
  const { standing, plan } = await openingsAndPlan(
    project,
    look,
    look ? await answersOn(db, projectId) : [],
    now,
    rules,
    sources,
  );
  const listed = [...standing, ...onPlan(plan, rules)].find(
    ({ key }) => key === input.key,
  );
  await db.runTransaction(async (tx) => {
    // Read again with the write: a project deleted meanwhile keeps nothing.
    authorize(grant, await loadProject(db, projectId, tx), "record");
    const held = storedAnswerSchema.safeParse((await tx.get(ref)).data()).data;
    const about = held ?? listed;
    if (!about) {
      throw new RecordRuleBroken(
        "not-found",
        "That isn’t on this project’s scout",
      );
    }
    tx.set(
      ref,
      storedAnswerSchema.parse({
        projectId,
        uid: grant.principalId,
        key: about.key,
        kind: about.kind,
        title: about.title,
        organization: about.organization,
        askedOn: input.askedOn,
        said: input.said,
        answeredOn: input.answeredOn,
        note: input.note === undefined ? (held?.note ?? null) : input.note,
        share: input.share ?? held?.share ?? false,
        updatedAt: now.toISOString(),
      }),
    );
  });
}

export async function forgetScoutAnswer(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  key: string,
): Promise<void> {
  requireScout(grant);
  authorize(grant, await loadProject(db, projectId), "record");
  await answerRef(db, projectId, grant.principalId, key).delete();
}

/** What a project's scout found since `cursor`; null when it isn't there for this key. */
export async function readScoutNews(
  db: Firestore,
  grant: ActorGrant,
  query: {
    readonly projectId: string;
    readonly cursor: string | null;
    readonly limit: number;
  },
  now: Date,
  sources?: OpeningSources,
): Promise<ScoutNews | null> {
  if (!scoutOpenFor(grant.principalId)) {
    return null;
  }
  const project = await findProject(db, query.projectId);
  try {
    if (!project) {
      return null;
    }
    authorize(grant, project, "read");
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return null;
    }
    throw error;
  }
  const look = await lookOf(db, project.id);
  return look
    ? scoutNews({
        look,
        // One whose page doesn’t say, or that opens later, hasn’t opened.
        standing: (await openingsOf(project, look, now, sources)).filter(
          ({ status = "open" }) => status === "open",
        ),
        cursor: query.cursor,
        limit: query.limit,
      })
    : null;
}
