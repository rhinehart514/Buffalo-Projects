import {
  checkDataSchema,
  problemWords,
  recipeSchema,
  recordEventSchema,
  recordLoopSchema,
  recordProjectSchema,
  sameProblem,
  problemLikeness,
  type Actor,
  type ApplyRecipeInput,
  type Assignee,
  type Recipe,
  type RecipeOffer,
  type RecordEvent,
  type RecordLoop,
  type RecordProject,
  type Severity,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { ClosedLoop } from "./afterClose";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import {
  child,
  loadProject,
  projectRef,
  RECORD_COLLECTIONS,
  recordEvents,
} from "./store";

/**
 * Recipes: a fix that worked on one project, kept so every other project
 * with the same open problem is offered it. Built on store.ts's helpers; the
 * recipes collection belongs here.
 */

/** Work that fixes something, as opposed to bookkeeping. */
const FIX_KINDS = new Set(["note", "check", "deploy", "release", "commit"]);
const FIX_LENGTH = 1200;

function actorKey(actor: Actor): string {
  switch (actor.kind) {
    case "person":
      return `person:${actor.id}`;
    case "agent":
      return `agent:${actor.holderId}:${actor.label.trim().toLowerCase()}`;
    case "source":
      return `source:${actor.sourceId}`;
    default:
      return `system:${actor.job}`;
  }
}

/** Whom to hand a fix back to: the person, or that person's agent by name. */
export function assigneeOf(actor: Actor): Assignee | null {
  if (actor.kind === "person") {
    return { holderId: actor.id, label: null };
  }
  if (actor.kind === "agent") {
    return { holderId: actor.holderId, label: actor.label };
  }
  return null;
}

function recipesRef(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.recipes);
}

function describe(event: RecordEvent): string {
  const body = event.body ? ` — ${event.body.replace(/\s+/gu, " ")}` : "";
  return `${event.title}${body}`.slice(0, FIX_LENGTH);
}

/**
 * What fixed a closed item: the evidence its closer named, or else the
 * closer's own newest note, check or deploy from before it closed.
 */
async function fixOf(
  db: Firestore,
  projectId: string,
  loop: RecordLoop,
): Promise<{ events: RecordEvent[] } | null> {
  if (!loop.closedBy || !loop.closedAt) {
    return null;
  }
  const named = loop.evidence.length
    ? await db.getAll(
        ...loop.evidence.map((eventId) =>
          child(db, projectId, RECORD_COLLECTIONS.events, eventId),
        ),
      )
    : [];
  const evidence = named
    .filter((snap) => snap.exists)
    .map((snap) => recordEventSchema.parse(snap.data()));
  if (evidence.length) {
    return { events: evidence };
  }
  const closer = actorKey(loop.closedBy);
  const recent = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .orderBy("recordedAt", "desc")
    .limit(60)
    .get();
  const own = recent.docs
    .map((snap) => recordEventSchema.parse(snap.data()))
    .filter(
      (event) =>
        FIX_KINDS.has(event.kind) &&
        actorKey(event.actor) === closer &&
        event.recordedAt <= (loop.closedAt ?? event.recordedAt) &&
        event.recordedAt >= loop.openedAt,
    );
  const newest = own[0];
  return newest ? { events: [newest] } : null;
}

/**
 * A follow-up to every close: a finding or task closed as done, with
 * something that says how, becomes a recipe. Once per item.
 */
export async function keepRecipe(
  db: Firestore,
  closed: ClosedLoop,
): Promise<void> {
  const { loop } = closed;
  if (
    loop.outcome !== "done" ||
    loop.run ||
    (loop.kind !== "finding" && loop.kind !== "task") ||
    !loop.closedBy ||
    !loop.closedAt
  ) {
    return;
  }
  const ref = recipesRef(db).doc(`${closed.projectId}_${loop.id}`);
  if ((await ref.get()).exists) {
    return;
  }
  const words = problemWords(loop.title);
  if (words.length < 3) {
    return;
  }
  const fix = await fixOf(db, closed.projectId, loop);
  if (!fix) {
    return;
  }
  const project = await loadProject(db, closed.projectId);
  const check = fix.events
    .map((event) =>
      event.kind === "check"
        ? checkDataSchema.safeParse(event.data).data
        : null,
    )
    .find((data) => data !== null && data !== undefined);
  const recipe: Recipe = recipeSchema.parse({
    id: ref.id,
    projectId: project.id,
    projectName: project.name,
    loopId: loop.id,
    title: loop.title,
    words,
    checkName: check?.name ?? null,
    fix: fix.events.map(describe).join(" · ").slice(0, FIX_LENGTH),
    evidence: fix.events.map((event) => event.id).slice(0, 20),
    closedBy: loop.closedBy,
    closedAt: loop.closedAt,
    memberIds: project.memberIds,
    applied: {},
  });
  // create() fails if a concurrent close got there first: that's the same recipe.
  await ref.create(recipe).catch(() => undefined);
}

async function reachableProjects(
  db: Firestore,
  grant: ActorGrant,
  projectId: string | null,
): Promise<RecordProject[]> {
  if (projectId) {
    const project = await loadProject(db, projectId);
    authorize(grant, project, "read");
    return [project];
  }
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(1000)
    .get();
  return snap.docs
    .map((doc) => recordProjectSchema.parse(doc.data()))
    .filter((project) => {
      if (project.status !== "active") {
        return false;
      }
      try {
        authorize(grant, project, "read");
        return true;
      } catch {
        return false;
      }
    });
}

async function visibleRecipes(
  db: Firestore,
  grant: ActorGrant,
): Promise<Recipe[]> {
  const snap = await recipesRef(db)
    .where("memberIds", "array-contains", grant.principalId)
    .limit(500)
    .get();
  return snap.docs
    .map((doc) => recipeSchema.parse(doc.data()))
    .sort((a, b) => b.closedAt.localeCompare(a.closedAt));
}

const SEVERITY_ORDER: Readonly<Record<Severity, number>> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

/** Is this open item one a recipe could fix (not a job, not a recipe's own task)? */
function fixable(loop: RecordLoop): boolean {
  return (
    (loop.kind === "finding" || loop.kind === "task") &&
    !loop.run &&
    !loop.title.startsWith(APPLY_PREFIX)
  );
}

const APPLY_PREFIX = "Apply fix: ";

/**
 * Recipes from other projects that fit this person's open work: for one
 * project, or every active project they can reach. The best fit per item,
 * most serious first.
 */
export async function readRecipeOffers(
  db: Firestore,
  grant: ActorGrant,
  projectId: string | null,
): Promise<RecipeOffer[]> {
  const [projects, recipes] = await Promise.all([
    reachableProjects(db, grant, projectId),
    visibleRecipes(db, grant),
  ]);
  if (recipes.length === 0) {
    return [];
  }
  const offers: RecipeOffer[] = [];
  for (const project of projects) {
    const open = await projectRef(db, project.id)
      .collection(RECORD_COLLECTIONS.loops)
      .where("state", "in", ["open", "claimed"])
      .limit(500)
      .get();
    for (const loop of open.docs.map((doc) =>
      recordLoopSchema.parse(doc.data()),
    )) {
      if (!fixable(loop)) {
        continue;
      }
      const words = problemWords(loop.title);
      const key = `${project.id}_${loop.id}`;
      const best = recipes
        .filter(
          (recipe) =>
            recipe.projectId !== project.id &&
            recipe.applied[key] === undefined &&
            sameProblem(recipe.words, words),
        )
        .map((recipe) => ({
          recipe,
          likeness: problemLikeness(recipe.words, words),
        }))
        .sort((a, b) => b.likeness - a.likeness)[0];
      if (!best) {
        continue;
      }
      const { recipe } = best;
      offers.push({
        recipe: {
          id: recipe.id,
          projectId: recipe.projectId,
          projectName: recipe.projectName,
          loopId: recipe.loopId,
          title: recipe.title,
          checkName: recipe.checkName,
          fix: recipe.fix,
          evidence: recipe.evidence,
          closedBy: recipe.closedBy,
          closedAt: recipe.closedAt,
        },
        target: {
          projectId: project.id,
          projectName: project.name,
          loopId: loop.id,
          title: loop.title,
          severity: loop.severity ?? null,
        },
        likeness: Math.round(best.likeness * 100) / 100,
      });
    }
  }
  return offers.sort(
    (a, b) =>
      (a.target.severity ? SEVERITY_ORDER[a.target.severity] : 5) -
        (b.target.severity ? SEVERITY_ORDER[b.target.severity] : 5) ||
      b.likeness - a.likeness,
  );
}

/**
 * Apply a recipe to an open item on another project: a task there, handed
 * to whoever fixed it before (or whoever the caller names), saying what
 * worked and where. Applying twice is the same task.
 */
export async function applyRecipe(
  db: Firestore,
  grant: ActorGrant,
  input: ApplyRecipeInput,
  now: Date,
): Promise<{ readonly taskLoopId: string | null; readonly recipe: Recipe }> {
  const ref = recipesRef(db).doc(input.recipeId);
  const snap = await ref.get();
  const recipe = snap.exists ? recipeSchema.parse(snap.data()) : null;
  if (!recipe || !recipe.memberIds.includes(grant.principalId)) {
    throw new RecordRuleBroken("not-found", "That recipe is unavailable");
  }
  if (recipe.projectId === input.projectId) {
    throw new RecordRuleBroken(
      "invalid",
      "That fix is already on this project",
    );
  }
  const project = await loadProject(db, input.projectId);
  authorize(grant, project, "record");
  const loopSnap = await child(
    db,
    input.projectId,
    RECORD_COLLECTIONS.loops,
    input.loopId,
  ).get();
  const target = loopSnap.exists
    ? recordLoopSchema.parse(loopSnap.data())
    : null;
  if (!target || target.state === "closed" || !fixable(target)) {
    throw new RecordRuleBroken("conflict", "That item isn't open any more");
  }
  const named = input.to ?? assigneeOf(recipe.closedBy);
  // Hand it only to someone on this project; otherwise it waits unhanded.
  const assignee = named && project.members[named.holderId] ? named : null;
  const data = Object.fromEntries(
    Object.entries({ severity: target.severity, assignee }).filter(
      ([, value]) => value !== undefined && value !== null,
    ),
  );
  const [result] = await recordEvents(
    db,
    grant,
    input.projectId,
    [
      {
        clientId: `recipe-${recipe.id}-${target.id}`.slice(0, 200),
        kind: "task",
        title: `${APPLY_PREFIX}${target.title}`.slice(0, 280),
        body: `Fixed on ${recipe.projectName}: ${recipe.fix}`.slice(0, 4000),
        data,
      },
    ],
    now,
  );
  const key = `${input.projectId}_${target.id}`;
  const applied = {
    projectId: input.projectId,
    loopId: target.id,
    taskLoopId: result?.loopId ?? null,
    at: now.toISOString(),
    by: grant.actor,
  };
  await ref.update({ [`applied.${key}`]: applied });
  return {
    taskLoopId: applied.taskLoopId,
    recipe: { ...recipe, applied: { ...recipe.applied, [key]: applied } },
  };
}

/** The newest recipe on a project whose fix a check proves: who fixed it last. */
export async function lastFixerOf(
  db: Firestore,
  projectId: string,
  checkName: string,
): Promise<Actor | null> {
  const snap = await recipesRef(db)
    .where("projectId", "==", projectId)
    .limit(200)
    .get();
  const recipes = snap.docs
    .map((doc) => recipeSchema.parse(doc.data()))
    .sort((a, b) => b.closedAt.localeCompare(a.closedAt));
  const proven = recipes.find(
    (recipe) => recipe.checkName?.toLowerCase() === checkName.toLowerCase(),
  );
  return proven?.closedBy ?? null;
}
