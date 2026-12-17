import { createHash } from "node:crypto";

import {
  actorSchema,
  recordProjectSchema,
  switchboardChangeSchema,
  type RecordProject,
  type SwitchboardChange,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import { routeKindWords, ruleWords, scopeKey, targetKey } from "./handoffRules";
import {
  applySwitchboardChange,
  ownsScope,
  readRulesContext,
  targetNames,
} from "./handoffRulesStore";
import {
  createHandoff,
  readProjectRules,
  updateHandoff,
  type HandoffRead,
} from "./handoffStore";

/**
 * An agent asks its person to turn a rule on or confirm a route (12/17),
 * the way it asks to change a team (teams/asks.ts): a handoff to its person
 * waiting on one approval at the handoff's page. Nothing changes until a
 * signed-in person says yes there; then the change is theirs
 * (`carryOutRuleAsk`). What the yes will do is kept beside the handoff:
 *
 * recordHandoffRuleAsks/{handoffId}   { projectId, change, proposedBy, holderId, askedAt }
 */

const asks = (db: Firestore) =>
  db.collection(RECORD_COLLECTIONS.handoffRuleAsks);

const storedSchema = z.object({
  projectId: z.string().min(1),
  change: switchboardChangeSchema,
  proposedBy: actorSchema,
  holderId: z.string().min(1),
  askedAt: z.string(),
});

export interface RuleAskResult {
  /** asked: waiting on the person's yes at link. already: nothing to ask. done: a person's change, made. */
  readonly status: "asked" | "already" | "done";
  readonly link: string | null;
  readonly handoffId: string | null;
  readonly note: string;
}

const short = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 16);

async function loadProject(
  db: Firestore,
  projectId: string,
): Promise<RecordProject> {
  const snap = await projectRef(db, projectId).get();
  if (!snap.exists) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  return recordProjectSchema.parse(snap.data());
}

/**
 * A change to a project's rules or routes: made at once by a signed-in
 * owner; asked of its person by an agent, which can only ask to turn a rule
 * on or confirm a route.
 */
export async function changeRules(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  change: SwitchboardChange,
  now: Date,
): Promise<RuleAskResult> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  if (grant.actor.kind !== "agent") {
    const note = await applySwitchboardChange(db, grant, project, change, now);
    return { status: "done", link: null, handoffId: null, note };
  }
  const agent = grant.actor;
  if ("removeRoute" in change || ("rule" in change && !change.on)) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a person turns a rule off or removes a route, in Settings. You can ask them to turn a rule on or confirm a route",
    );
  }
  const context = await readRulesContext(db, projectId);
  const scope =
    "rule" in change
      ? context.scope
      : change.route.scope === "team" && context.teamId
        ? { kind: "team" as const, id: context.teamId }
        : { kind: "project" as const, id: projectId };
  if (!(await ownsScope(db, agent.holderId, project, scope))) {
    throw new RecordRuleBroken(
      "forbidden",
      scope.kind === "team"
        ? "Only the team's owner turns its rules on and confirms team routes; your person isn't its owner"
        : `Only an owner of ${project.name} turns its rules on and confirms its routes; your person isn't one`,
    );
  }
  let ask: string;
  let consent: string;
  if ("rule" in change) {
    if (context.settings.on[change.rule]) {
      return {
        status: "already",
        link: null,
        handoffId: null,
        note: `"${ruleWords(change.rule).name}" is already on`,
      };
    }
    const rule = ruleWords(change.rule);
    ask = `Turn on the rule "${rule.name}"`;
    consent = `Turn on "${rule.name}" ${scope.kind === "team" ? "for every project in the team" : `for ${project.name}`}. ${rule.says}`;
  } else {
    const kind = change.route.kind;
    const existing = context.routes.find(
      (r) =>
        r.scopeKey === scopeKey(scope) &&
        r.kind === kind &&
        r.confirmedBy !== null &&
        targetKey(r.to) === targetKey(change.route.to),
    );
    if (existing) {
      return {
        status: "already",
        link: null,
        handoffId: null,
        note: "That route is already confirmed",
      };
    }
    const name =
      (await targetNames(db, [change.route.to])).get(
        targetKey(change.route.to),
      ) ?? "them";
    const words = routeKindWords(kind);
    const where =
      scope.kind === "team" ? "every project in the team" : project.name;
    ask = `Route ${words} on ${where} to ${name}`;
    consent = `From now on, asks for ${words} on ${where} go to ${name} unless someone names who. Each step that publishes, sends or applies still needs a person's yes.`;
  }
  const created = await createHandoff(
    db,
    grant,
    projectId,
    {
      clientId: `rule-ask:${short(JSON.stringify(change))}:${now.toISOString().slice(0, 10)}`,
      ask: ask.slice(0, 200),
      to: { kind: "person", id: agent.holderId },
      needsPerson: true,
    },
    now,
  );
  const handoff =
    created.state === "submitted"
      ? await updateHandoff(
          db,
          grant,
          projectId,
          created.id,
          { state: "input-required", consent: { ask: consent.slice(0, 300) } },
          now,
        )
      : created;
  await asks(db).doc(handoff.id).set({
    projectId,
    change,
    proposedBy: agent,
    holderId: agent.holderId,
    askedAt: now.toISOString(),
  });
  return {
    status: "asked",
    link: handoff.link,
    handoffId: handoff.id,
    note: "Give your person the link: it takes effect only when they approve it there",
  };
}

/**
 * After a person answers an approval: if it asked to turn a rule on or
 * confirm a route, a yes makes the change as the person's own act and
 * finishes the handoff (or fails it, saying why). A no is let go.
 */
export async function carryOutRuleAsk(
  db: Firestore,
  grant: ActorGrant,
  handoff: HandoffRead,
  now: Date,
): Promise<HandoffRead> {
  const ref = asks(db).doc(handoff.id);
  const stored = storedSchema.safeParse((await ref.get()).data()).data;
  if (!stored || !handoff.consent || handoff.consent.status === "pending") {
    return handoff;
  }
  await ref.delete();
  if (handoff.consent.status === "declined") {
    return handoff;
  }
  try {
    const project = await loadProject(db, stored.projectId);
    const message = await applySwitchboardChange(
      db,
      grant,
      project,
      stored.change,
      now,
      stored.proposedBy,
    );
    return await updateHandoff(
      db,
      grant,
      stored.projectId,
      handoff.id,
      { state: "completed", message: message.slice(0, 900) },
      now,
    );
  } catch (error) {
    if (!(error instanceof RecordRuleBroken)) {
      throw error;
    }
    return updateHandoff(
      db,
      grant,
      stored.projectId,
      handoff.id,
      { state: "failed", message: error.message.slice(0, 900) },
      now,
    );
  }
}

const teamNameSchema = z.object({ name: z.string() });
const memberSchema = z.object({ teamId: z.string(), role: z.string() });

/** One place rules are turned on, with the projects it covers, for Settings. */
export interface RulesPlace {
  readonly scope: { readonly kind: "project" | "team"; readonly id: string };
  readonly name: string;
  readonly canChange: boolean;
  readonly rules: Awaited<ReturnType<typeof readProjectRules>>["rules"];
  readonly projects: readonly Awaited<ReturnType<typeof readProjectRules>>[];
}

/**
 * Every place a signed-in person turns rules on: each team they own and each
 * project they own in no team, with each project's routes and suggested
 * routes. Only theirs to change.
 */
export async function readMyRules(
  db: Firestore,
  grant: ActorGrant,
): Promise<RulesPlace[]> {
  if (grant.scopes !== "person" || grant.actor.kind !== "person") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a signed-in person reads this",
    );
  }
  const uid = grant.actor.id;
  const [projectsSnap, teamsSnap] = await Promise.all([
    db
      .collection(RECORD_COLLECTIONS.projects)
      .where("memberIds", "array-contains", uid)
      .limit(200)
      .get(),
    db.collection("teamMembers").where("uid", "==", uid).limit(50).get(),
  ]);
  const ownedTeams = teamsSnap.docs.flatMap((doc) => {
    const member = memberSchema.safeParse(doc.data()).data;
    return member?.role === "owner" ? [member.teamId] : [];
  });
  const ids = new Set<string>();
  for (const doc of projectsSnap.docs) {
    const project = recordProjectSchema.safeParse(doc.data()).data;
    if (project?.members[uid] === "owner" && project.status !== "archived") {
      ids.add(project.id);
    }
  }
  for (const teamId of ownedTeams) {
    const links = await db
      .collection(RECORD_COLLECTIONS.teamLinks)
      .where("teamId", "==", teamId)
      .limit(200)
      .get();
    for (const doc of links.docs) {
      ids.add(doc.id);
    }
  }
  const places = new Map<string, RulesPlace>();
  for (const projectId of ids) {
    const read = await readProjectRules(db, grant, projectId).catch(() => null);
    if (!read) {
      continue;
    }
    const key = scopeKey(read.ruleScope);
    const place = places.get(key);
    if (place) {
      places.set(key, { ...place, projects: [...place.projects, read] });
      continue;
    }
    const name =
      read.ruleScope.kind === "team"
        ? (teamNameSchema.safeParse(
            (await db.collection("teams").doc(read.ruleScope.id).get()).data(),
          ).data?.name ?? "Your team")
        : read.projectName;
    places.set(key, {
      scope: read.ruleScope,
      name,
      canChange: read.canChange,
      rules: read.rules,
      projects: [read],
    });
  }
  return [...places.values()].sort((a, b) =>
    a.scope.kind === b.scope.kind
      ? a.name.localeCompare(b.name)
      : a.scope.kind === "team"
        ? -1
        : 1,
  );
}
