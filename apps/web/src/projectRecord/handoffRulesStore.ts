import {
  agentKeySchema,
  checkDataSchema,
  HANDOFF_LIMITS,
  handoffRouteSchema,
  handoffSchema,
  switchboardScopeSchema,
  type Actor,
  type AgentKey,
  type DoneWhen,
  type Handoff,
  type HandoffParty,
  type HandoffRoute,
  type HandoffRuleId,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  type RouteTarget,
  type SwitchboardChange,
  type SwitchboardScope,
} from "@buffalo/schema";
import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  Query,
  QuerySnapshot,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken, type ActorGrant } from "./core";
import { SITE_CHECK } from "./doneWhen";
import {
  ownerFor,
  openRuleAsk,
  routeId,
  routeKindWords,
  routeParty,
  routesFor,
  routeInEffect,
  ruleDetail,
  ruleMessage,
  RULES,
  runsToday,
  scopeKey,
  siteWords,
  suggestedRoutes,
  targetKey,
  type RuleRuns,
  type SuggestedRoute,
} from "./handoffRules";
import { planRuleHandoff } from "./handoffs";
import { readPeople } from "./people";

import { getSiteUrl } from "@/lib/siteOrigin";

/**
 * Where rules and standing routes are kept (12/17), and the reads a write
 * needs: which are on for a project, which route takes an ask, and the
 * site-down rule opening its ask inside the site reader's own write. Pure
 * rules are handoffRules.ts; the nightly rules are handoffRulesNightly.ts;
 * an agent asking its person is handoffRulesAsks.ts.
 */

const onSchema = z.object({ by: z.string().min(1), at: z.string() });
const settingsSchema = z.object({
  scope: switchboardScopeSchema,
  on: z
    .object({
      "site-down": onSchema.optional(),
      waited: onSchema.optional(),
      quiet: onSchema.optional(),
    })
    .default({}),
  /** Everyone named in on, so deleting an account finds it. */
  people: z.array(z.string()).default([]),
});
export type RuleSettings = z.infer<typeof settingsSchema>;

const runsSchema = z.object({
  day: z.string(),
  count: z.number().int().min(0),
  last: z.record(z.string(), z.string()).default({}),
});
const linkSchema = z.object({ teamId: z.string().min(1) });
const teamMemberSchema = z.object({ role: z.string() });

export function rulesCol(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.handoffRules);
}
export function routesCol(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.handoffRoutes);
}
export function runsRef(db: Firestore, projectId: string) {
  return db.collection(RECORD_COLLECTIONS.handoffRuleRuns).doc(projectId);
}
function handoffsCol(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.handoffs);
}

function site(): string {
  return getSiteUrl().replace(/\/$/u, "");
}

function read(tx: Transaction | null, ref: DocumentReference) {
  return tx ? tx.get(ref) : ref.get();
}
function query(tx: Transaction | null, q: Query): Promise<QuerySnapshot> {
  return tx ? tx.get(q) : q.get();
}

export function parseSettings(
  snap: DocumentSnapshot,
  scope: SwitchboardScope,
): RuleSettings {
  return (
    settingsSchema.safeParse(snap.data()).data ?? { scope, on: {}, people: [] }
  );
}

export function parseRuns(snap: DocumentSnapshot): RuleRuns | null {
  return runsSchema.safeParse(snap.data()).data ?? null;
}

export function parsedHandoffs(snap: QuerySnapshot): Handoff[] {
  return snap.docs.flatMap((doc) => {
    const handoff = handoffSchema.safeParse(doc.data()).data;
    return handoff ? [handoff] : [];
  });
}

/** What decides a project's rules and routes: its team, the settings in force, its routes. */
export interface RulesContext {
  readonly teamId: string | null;
  /** Where its rules are turned on: its team, or itself when in no team. */
  readonly scope: SwitchboardScope;
  readonly settings: RuleSettings;
  /** Routes on the project and on its team, confirmed or not. */
  readonly routes: readonly HandoffRoute[];
}

export async function readRulesContext(
  db: Firestore,
  projectId: string,
  tx: Transaction | null = null,
): Promise<RulesContext> {
  const link = await read(
    tx,
    db.collection(RECORD_COLLECTIONS.teamLinks).doc(projectId),
  );
  const teamId = linkSchema.safeParse(link.data()).data?.teamId ?? null;
  const scope: SwitchboardScope = teamId
    ? { kind: "team", id: teamId }
    : { kind: "project", id: projectId };
  const keys = [
    scopeKey({ kind: "project", id: projectId }),
    ...(teamId ? [scopeKey({ kind: "team", id: teamId })] : []),
  ];
  const [settingsSnap, routeSnap] = await Promise.all([
    read(tx, rulesCol(db).doc(scopeKey(scope))),
    query(tx, routesCol(db).where("scopeKey", "in", keys).limit(100)),
  ]);
  return {
    teamId,
    scope,
    settings: parseSettings(settingsSnap, scope),
    routes: routeSnap.docs.flatMap((doc) => {
      const route = handoffRouteSchema.safeParse(doc.data()).data;
      return route ? [route] : [];
    }),
  };
}

async function readKeys(
  db: Firestore,
  tx: Transaction | null,
  keyIds: readonly string[],
): Promise<Map<string, AgentKey | null>> {
  const unique = [...new Set(keyIds)];
  if (!unique.length) {
    return new Map();
  }
  const refs = unique.map((id) =>
    db.collection(RECORD_COLLECTIONS.agentKeys).doc(id),
  );
  const snaps = tx ? await tx.getAll(...refs) : await db.getAll(...refs);
  return new Map(
    snaps.map((snap) => [
      snap.id,
      agentKeySchema.safeParse(snap.data()).data ?? null,
    ]),
  );
}

/**
 * Who confirmed routes hand an ask to, best first, each still able to take
 * work on the project. Routes no person confirmed are never read as one.
 */
export async function routeTakers(
  db: Firestore,
  tx: Transaction | null,
  project: Pick<RecordProject, "id" | "members">,
  context: RulesContext,
  doneWhen: DoneWhen | null | undefined,
): Promise<{ party: HandoffParty; route: HandoffRoute }[]> {
  const routes = routesFor(
    context.routes,
    doneWhen,
    project.id,
    context.teamId,
  );
  const keys = await readKeys(
    db,
    tx,
    routes.flatMap((r) => (r.to.kind === "agent" ? [r.to.keyId] : [])),
  );
  return routes.flatMap((route) => {
    const party = routeParty(
      project,
      route.to,
      route.to.kind === "agent" ? (keys.get(route.to.keyId) ?? null) : null,
    );
    return party ? [{ party, route }] : [];
  });
}

/** The party who turned a rule on, standing as who asked, while they can still work on it. */
function turnerParty(
  project: Pick<RecordProject, "members">,
  uid: string,
): HandoffParty | null {
  const role = project.members[uid];
  return role && role !== "viewer" ? { kind: "person", id: uid } : null;
}

function isFailingSiteCheck(event: RecordEvent): boolean {
  if (event.kind !== "check") {
    return false;
  }
  const check = checkDataSchema.safeParse(event.data).data;
  return (
    check?.name === SITE_CHECK && check.result === "fail" && !check.simulated
  );
}

/**
 * The site-down rule, read inside a site reader's write before any write: a
 * failing site check opens "Get <site> answering again" for the route that
 * takes site checks, or the project's owner, with the site check passing as
 * its done-when. Never while one is open for that site, never when the rule
 * is off, and at most the daily cap a project. Returns the writes, or null.
 */
export async function prepareSiteDown(
  db: Firestore,
  tx: Transaction,
  project: RecordProject,
  actor: Actor,
  events: readonly RecordEvent[],
  sources: ReadonlyMap<string, RecordSource>,
  now: Date,
): Promise<((tx: Transaction) => void) | null> {
  if (actor.kind !== "source") {
    return null;
  }
  const failing = events.find(
    (event) => event.sourceId === actor.sourceId && isFailingSiteCheck(event),
  );
  const source = sources.get(actor.sourceId);
  if (!failing || !source || source.kind !== "site" || source.proof) {
    return null;
  }
  const context = await readRulesContext(db, project.id, tx);
  const on = context.settings.on["site-down"];
  if (!on) {
    return null;
  }
  const key = `site-down:${source.id}`;
  const runs = runsRef(db, project.id);
  const [openSnap, runsSnap] = await Promise.all([
    tx.get(
      handoffsCol(db)
        .where("projectId", "==", project.id)
        .where("open", "==", true)
        .limit(HANDOFF_LIMITS.openPerProject),
    ),
    tx.get(runs),
  ]);
  const open = parsedHandoffs(openSnap);
  const today = runsToday(parseRuns(runsSnap), now);
  const from = turnerParty(project, on.by);
  if (
    openRuleAsk(open, key) ||
    today.count >= HANDOFF_LIMITS.ruleActionsPerDay ||
    open.length >= HANDOFF_LIMITS.openPerProject ||
    !from
  ) {
    return null;
  }
  const doneWhen: DoneWhen = { kind: "check", sourceId: source.id };
  const takers = await routeTakers(db, tx, project, context, doneWhen);
  const owner = ownerFor(project, on.by);
  const to =
    takers[0]?.party ?? (owner ? { kind: "person" as const, id: owner } : null);
  if (!to) {
    return null;
  }
  const people = await readPeople([on.by]);
  const routed = takers[0]
    ? ` Handed by the standing route for ${routeKindWords(takers[0].route.kind)}.`
    : "";
  const handoff = planRuleHandoff({
    projectId: project.id,
    rule: { id: "site-down", key },
    clientId: `rule:${key}:${failing.id}`,
    ask: `Get ${siteWords(source.label)} answering again`,
    detail: ruleDetail(
      "site-down",
      people[on.by]?.name ?? "the team's owner",
      `The site check of ${siteWords(source.label)} failed: ${failing.title}.${routed}`,
      site(),
    ),
    from,
    to,
    doneWhen,
    message: ruleMessage("site-down", site()),
    now,
  });
  return (write) => {
    write.set(handoffsCol(db).doc(handoff.id), handoff);
    write.set(runs, {
      day: today.day,
      count: today.count + 1,
      last: { ...today.last, [key]: now.toISOString() },
    });
  };
}

/* What a person or agent reads, and what a person changes. */

export interface RuleRead {
  readonly id: HandoffRuleId;
  readonly name: string;
  readonly says: string;
  readonly on: boolean;
  readonly turnedOnBy: string | null;
  readonly turnedOnAt: string | null;
}

export interface RouteRead {
  readonly id: string;
  readonly kind: string;
  readonly words: string;
  readonly scope: "project" | "team";
  readonly to: RouteTarget;
  readonly name: string;
  readonly inEffect: boolean;
  readonly confirmedBy: string | null;
  readonly confirmedAt: string | null;
}

export interface SwitchboardRead {
  /** Where its rules are turned on: its team, or the project in no team. */
  readonly ruleScope: SwitchboardScope;
  /** Whether the caller, as a signed-in person, may change them now. */
  readonly canChange: boolean;
  readonly how: string;
  readonly rules: readonly RuleRead[];
  readonly routes: readonly RouteRead[];
  readonly suggestedRoutes: readonly SuggestedRoute[];
}

/** Whether a person owns a scope: the project's owner, or the team's owner. */
export async function ownsScope(
  db: Firestore,
  uid: string,
  project: Pick<RecordProject, "members">,
  scope: SwitchboardScope,
): Promise<boolean> {
  if (scope.kind === "project") {
    return project.members[uid] === "owner";
  }
  const snap = await db
    .collection("teamMembers")
    .doc(`${scope.id}_${uid}`)
    .get();
  return teamMemberSchema.safeParse(snap.data()).data?.role === "owner";
}

function signedInPerson(grant: ActorGrant): string | null {
  return grant.scopes === "person" && grant.actor.kind === "person"
    ? grant.actor.id
    : null;
}

/** Names for route targets: "p:<uid>" and "a:<keyId>". */
export async function targetNames(
  db: Firestore,
  targets: readonly RouteTarget[],
): Promise<Map<string, string>> {
  const people = await readPeople(
    targets.flatMap((t) => (t.kind === "person" ? [t.id] : [])),
  );
  const keys = await readKeys(
    db,
    null,
    targets.flatMap((t) => (t.kind === "agent" ? [t.keyId] : [])),
  );
  const names = new Map<string, string>();
  for (const target of targets) {
    names.set(
      targetKey(target),
      target.kind === "person"
        ? (people[target.id]?.name ?? "Someone")
        : (keys.get(target.keyId)?.label ?? "An agent"),
    );
  }
  return names;
}

/**
 * A project's rules (in force from its team, or itself in no team), its
 * routes, and routes its history suggests. Read by anyone who may read the
 * project; only a signed-in owner changes them.
 */
export async function readSwitchboard(
  db: Firestore,
  grant: ActorGrant,
  project: RecordProject,
  completed: readonly Handoff[],
  labels: ReadonlyMap<string, string>,
): Promise<SwitchboardRead> {
  const context = await readRulesContext(db, project.id);
  const suggestionsBase = suggestedRoutes(
    completed,
    context.routes,
    project.id,
    new Map(),
    labels,
  );
  const names = await targetNames(db, [
    ...context.routes.map((route) => route.to),
    ...suggestionsBase.map((s) => s.to),
  ]);
  const people = await readPeople([
    ...Object.values(context.settings.on).map((on) => on.by),
    ...context.routes.flatMap((r) => (r.confirmedBy ? [r.confirmedBy] : [])),
  ]);
  const uid = signedInPerson(grant);
  const canChange = uid
    ? await ownsScope(db, uid, project, context.scope)
    : false;
  const where =
    context.scope.kind === "team"
      ? "the team's owner"
      : "an owner of this project";
  return {
    ruleScope: context.scope,
    canChange,
    how:
      grant.actor.kind === "agent"
        ? `Every rule is off until ${where} turns it on. To ask your person, call buffalo.handoff_rules { projectId, rule, on: true } or { projectId, route }: it hands them an approval; nothing changes until they say yes. You never turn one on yourself.`
        : `Every rule is off until ${where} turns it on, in Settings.`,
    rules: RULES.map((rule) => {
      const on = context.settings.on[rule.id];
      return {
        ...rule,
        on: Boolean(on),
        turnedOnBy: on ? (people[on.by]?.name ?? "Someone") : null,
        turnedOnAt: on?.at ?? null,
      };
    }),
    routes: context.routes.map((route) => ({
      id: route.id,
      kind: route.kind,
      words: routeKindWords(route.kind, labels),
      scope: route.scope.kind,
      to: route.to,
      name: names.get(targetKey(route.to)) ?? "Someone",
      inEffect: routeInEffect(route),
      confirmedBy: route.confirmedBy
        ? (people[route.confirmedBy]?.name ?? "Someone")
        : null,
      confirmedAt: route.confirmedAt,
    })),
    suggestedRoutes: suggestionsBase.map((s) => ({
      ...s,
      name: names.get(targetKey(s.to)) ?? s.name,
    })),
  };
}

function forbiddenWords(scope: SwitchboardScope): string {
  return scope.kind === "team"
    ? "Only the team's owner changes its rules and team routes"
    : "Only an owner of this project changes its rules and routes";
}

/**
 * A signed-in person who owns the scope turns a rule on or off, confirms a
 * route, or removes one, at once. `proposedBy` is the agent that asked, when
 * the change carries out an approval.
 */
export async function applySwitchboardChange(
  db: Firestore,
  grant: ActorGrant,
  project: RecordProject,
  change: SwitchboardChange,
  now: Date,
  proposedBy: Actor | null = null,
): Promise<string> {
  const uid = signedInPerson(grant);
  if (!uid) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a signed-in person turns rules on or confirms routes. Ask your person with buffalo.handoff_rules",
    );
  }
  const context = await readRulesContext(db, project.id);
  const at = now.toISOString();
  if ("rule" in change) {
    if (!(await ownsScope(db, uid, project, context.scope))) {
      throw new RecordRuleBroken("forbidden", forbiddenWords(context.scope));
    }
    const on = { ...context.settings.on };
    if (change.on) {
      on[change.rule] = { by: uid, at };
    } else {
      delete on[change.rule];
    }
    await rulesCol(db)
      .doc(scopeKey(context.scope))
      .set({
        scope: context.scope,
        on,
        people: [...new Set(Object.values(on).map((each) => each.by))],
      });
    const name = RULES.find((rule) => rule.id === change.rule)!.name;
    return `${change.on ? "Turned on" : "Turned off"}: ${name}`;
  }
  if ("removeRoute" in change) {
    const route = context.routes.find((r) => r.id === change.removeRoute);
    if (!route) {
      throw new RecordRuleBroken("not-found", "That route is gone");
    }
    if (!(await ownsScope(db, uid, project, route.scope))) {
      throw new RecordRuleBroken("forbidden", forbiddenWords(route.scope));
    }
    await routesCol(db).doc(route.id).delete();
    return `Removed the route for ${routeKindWords(route.kind)}`;
  }
  const scope: SwitchboardScope =
    change.route.scope === "team"
      ? context.teamId
        ? { kind: "team", id: context.teamId }
        : (() => {
            throw new RecordRuleBroken(
              "invalid",
              'This project is in no team: pass scope "project"',
            );
          })()
      : { kind: "project", id: project.id };
  if (!(await ownsScope(db, uid, project, scope))) {
    throw new RecordRuleBroken("forbidden", forbiddenWords(scope));
  }
  const target = change.route.to;
  const keys = await readKeys(
    db,
    null,
    target.kind === "agent" ? [target.keyId] : [],
  );
  const party = routeParty(
    project,
    target,
    target.kind === "agent" ? (keys.get(target.keyId) ?? null) : null,
  );
  if (!party) {
    throw new RecordRuleBroken(
      "invalid",
      "Route to an owner or contributor on this project, or an agent whose key reaches it and can record",
    );
  }
  const id = routeId(scope, change.route.kind);
  const others = context.routes.filter(
    (r) => r.scopeKey === scopeKey(scope) && r.id !== id,
  );
  if (others.length >= HANDOFF_LIMITS.routesPerScope) {
    throw new RecordRuleBroken(
      "conflict",
      `A project or team holds at most ${HANDOFF_LIMITS.routesPerScope} routes; remove one first`,
    );
  }
  const route: HandoffRoute = handoffRouteSchema.parse({
    id,
    scope,
    scopeKey: scopeKey(scope),
    kind: change.route.kind,
    to: target,
    confirmedBy: uid,
    confirmedAt: at,
    proposedBy: proposedBy ?? grant.actor,
    createdAt: at,
    involved: [
      ...new Set([
        uid,
        party.kind === "agent"
          ? party.holderId
          : party.kind === "person"
            ? party.id
            : uid,
      ]),
    ],
  });
  await routesCol(db).doc(id).set(route);
  const names = await targetNames(db, [target]);
  return `Routed ${routeKindWords(route.kind)} ${scope.kind === "team" ? "on every project in the team" : "on this project"} to ${names.get(targetKey(target))}. Each step that publishes, sends or applies still needs a person's yes.`;
}

/** Deleting an account: routes naming them go, and rules they turned on go off. */
export async function forgetHandoffRulesOf(
  db: Firestore,
  uid: string,
): Promise<void> {
  const [routes, settings] = await Promise.all([
    routesCol(db).where("involved", "array-contains", uid).limit(500).get(),
    rulesCol(db).where("people", "array-contains", uid).limit(500).get(),
  ]);
  const batch = db.batch();
  for (const doc of routes.docs) {
    batch.delete(doc.ref);
  }
  for (const doc of settings.docs) {
    const parsed = settingsSchema.safeParse(doc.data()).data;
    if (!parsed) {
      batch.delete(doc.ref);
      continue;
    }
    const on = Object.fromEntries(
      Object.entries(parsed.on).filter(([, each]) => each.by !== uid),
    );
    batch.set(doc.ref, {
      scope: parsed.scope,
      on,
      people: parsed.people.filter((person) => person !== uid),
    });
  }
  await batch.commit();
}
