import {
  type AgentKey,
  type DoneWhen,
  type Handoff,
  type HandoffParty,
  type HandoffRoute,
  type HandoffRuleId,
  type RecordProject,
  type RouteKind,
  type RouteTarget,
  type SwitchboardScope,
} from "@buffalo/schema";

/**
 * Rules and standing routes (12/17), pure. A rule opens an ask (or hands one
 * back) from evidence alone, once a team's owner (or the owner of a project
 * in no team) turned it on; a route hands asks of one kind to one person or
 * agent, once a person confirmed it. Neither sends anything: the ask lands
 * in Needs you and in an agent's buffalo.handoffs. Neither ever changes what
 * needs a person: a route only picks who takes the ask.
 */

/**
 * Days a handoff sits on someone else's move before the waited rule hands it
 * back: the same 3 days after which Needs you raises it (ESCALATE_DAYS in
 * queue.ts, kept equal by a test).
 */
export const WAITED_DAYS = 3;
/** Days with no source evidence before the quiet rule asks. */
export const QUIET_RULE_DAYS = 14;
/** Where a person turns rules off and removes routes. */
export const RULES_PATH = "/app/settings#handoff-rules";

export interface RuleWords {
  readonly id: HandoffRuleId;
  readonly name: string;
  readonly says: string;
}

/** Every rule, in words a person and an agent read the same way. */
export const RULES: readonly RuleWords[] = [
  {
    id: "site-down",
    name: "When a site check fails",
    says: 'Opens "Get <site> answering again" for whoever takes site checks (a route), or else the project\'s owner. It closes itself when the site check passes. One open ask per site.',
  },
  {
    id: "waited",
    name: `When a handoff waits ${WAITED_DAYS} days`,
    says: `A handoff that has waited ${WAITED_DAYS} days on someone's move goes back to who asked, with "Waited ${WAITED_DAYS} days on <who>", and rises in their Needs you.`,
  },
  {
    id: "quiet",
    name: `When a project goes quiet for ${QUIET_RULE_DAYS} days`,
    says: `With no source evidence for ${QUIET_RULE_DAYS} days, asks the project's owner "Keep <project> going or move it to the back burner?". It closes itself on new source evidence or when the project moves to the back burner.`,
  },
];

export function ruleWords(id: HandoffRuleId): RuleWords {
  return RULES.find((rule) => rule.id === id)!;
}

/** The detail every rule-opened ask carries: which rule, and how to turn it off. */
export function ruleDetail(
  id: HandoffRuleId,
  turnedOnBy: string,
  what: string,
  site: string,
): string {
  return `${what}\n\nThe "${ruleWords(id).name}" rule opened this, turned on by ${turnedOnBy}. Turn it off in Settings: ${site}${RULES_PATH}`;
}

/** A site as a person says it: no scheme, no trailing slash. */
export function siteWords(address: string): string {
  return address.replace(/^https?:\/\//iu, "").replace(/\/$/u, "");
}

export function ruleMessage(id: HandoffRuleId, site: string): string {
  return `Opened by the rule "${ruleWords(id).name}". Turn it off at ${site}${RULES_PATH}`;
}

/** Where a rule or route lives: a team, or a project in no team. */
export function scopeKey(scope: SwitchboardScope): string {
  return `${scope.kind === "team" ? "t" : "p"}_${scope.id}`;
}

/** The kind of ask a done-when makes it, for routes. Null: no done-when, no route. */
export function routeKindOf(
  doneWhen: DoneWhen | null | undefined,
): RouteKind | null {
  if (!doneWhen) {
    return null;
  }
  return doneWhen.kind === "commit"
    ? `commit:${doneWhen.sourceId}`
    : doneWhen.kind;
}

/** A route's kind in words: "site checks", "commits on koda/app". */
export function routeKindWords(
  kind: RouteKind,
  labels: ReadonlyMap<string, string> = new Map(),
): string {
  if (kind.startsWith("commit:")) {
    const sourceId = kind.slice("commit:".length);
    return `commits on ${labels.get(sourceId) ?? "one repository"}`;
  }
  switch (kind) {
    case "ship":
      return "deploys and releases";
    case "commit":
      return "commits";
    case "check":
      return "site checks";
    case "measure":
      return "measures";
    default:
      return "pages answering";
  }
}

/** The route id: one per kind per team or project, so confirming another replaces it. */
export function routeId(scope: SwitchboardScope, kind: RouteKind): string {
  const raw = `${scopeKey(scope)}__${kind.replace(":", "_")}`;
  return `r${raw.replace(/[^A-Za-z0-9_-]/gu, "-")}`.slice(0, 128);
}

/** Only a route a signed-in person confirmed ever takes effect. */
export function routeInEffect(route: HandoffRoute): boolean {
  return route.confirmedBy !== null && route.confirmedAt !== null;
}

/**
 * The routes that would take an ask, best first: this project's own route
 * for the exact kind, then its route for any commit, then the team's in
 * the same order. A route no person confirmed is never one of them.
 */
export function routesFor(
  routes: readonly HandoffRoute[],
  doneWhen: DoneWhen | null | undefined,
  projectId: string,
  teamId: string | null,
): HandoffRoute[] {
  const kind = routeKindOf(doneWhen);
  if (!kind) {
    return [];
  }
  const kinds = kind.startsWith("commit:") ? [kind, "commit"] : [kind];
  const scopes: SwitchboardScope[] = [
    { kind: "project", id: projectId },
    ...(teamId ? [{ kind: "team" as const, id: teamId }] : []),
  ];
  const found: HandoffRoute[] = [];
  for (const scope of scopes) {
    for (const each of kinds) {
      const route = routes.find(
        (r) =>
          routeInEffect(r) && r.scopeKey === scopeKey(scope) && r.kind === each,
      );
      if (route) {
        found.push(route);
      }
    }
  }
  return found;
}

/** A route's target as a handoff's to input. */
export function routeTo(target: RouteTarget): RouteTarget {
  return target.kind === "person"
    ? { kind: "person", id: target.id }
    : { kind: "agent", keyId: target.keyId };
}

export function targetKey(target: RouteTarget): string {
  return target.kind === "person" ? `p:${target.id}` : `a:${target.keyId}`;
}

/** A route that history suggests: one party closed this many asks of a kind here. */
export interface SuggestedRoute {
  readonly kind: RouteKind;
  readonly words: string;
  readonly to: RouteTarget;
  readonly name: string;
  readonly closed: number;
  /** What an agent passes to buffalo.handoff_rules to ask its person to confirm it. */
  readonly confirm: {
    readonly route: {
      readonly kind: RouteKind;
      readonly to: RouteTarget;
      readonly scope: "project";
    };
  };
}

/** Closed asks of one kind by one party before a route is suggested. */
export const SUGGEST_AFTER = 3;

/**
 * Routes history suggests on a project: whoever closed at least three asks
 * of a kind there, where no route for that kind is in effect. Counts, never
 * a score; a person confirms each one or it never takes effect.
 */
export function suggestedRoutes(
  completed: readonly Handoff[],
  routes: readonly HandoffRoute[],
  projectId: string,
  names: ReadonlyMap<string, string>,
  labels: ReadonlyMap<string, string> = new Map(),
): SuggestedRoute[] {
  const counts = new Map<
    string,
    { kind: RouteKind; to: RouteTarget; n: number }
  >();
  for (const handoff of completed) {
    const kind = routeKindOf(handoff.doneWhen);
    if (
      !kind ||
      handoff.projectId !== projectId ||
      handoff.state !== "completed" ||
      (handoff.to.kind !== "person" && handoff.to.kind !== "agent")
    ) {
      continue;
    }
    const to: RouteTarget =
      handoff.to.kind === "person"
        ? { kind: "person", id: handoff.to.id }
        : { kind: "agent", keyId: handoff.to.keyId };
    const key = `${kind}\n${targetKey(to)}`;
    const seen = counts.get(key);
    counts.set(key, { kind, to, n: (seen?.n ?? 0) + 1 });
  }
  const routed = new Set(
    routes
      .filter(
        (route) =>
          routeInEffect(route) &&
          route.scopeKey === scopeKey({ kind: "project", id: projectId }),
      )
      .map((route) => route.kind),
  );
  return [...counts.values()]
    .filter(({ kind, n }) => n >= SUGGEST_AFTER && !routed.has(kind))
    .sort((a, b) => b.n - a.n)
    .map(({ kind, to, n }) => ({
      kind,
      words: routeKindWords(kind, labels),
      to,
      name: names.get(targetKey(to)) ?? "Someone",
      closed: n,
      confirm: { route: { kind, to, scope: "project" } },
    }));
}

/**
 * The party a route hands to, if it can still take work on this project: a
 * person who owns or contributes to it, or a live key of theirs that reaches
 * it and can record. Null: the route is skipped.
 */
export function routeParty(
  project: Pick<RecordProject, "id" | "members">,
  target: RouteTarget,
  key: AgentKey | null,
): HandoffParty | null {
  const canWork = (uid: string) =>
    Object.hasOwn(project.members, uid) && project.members[uid] !== "viewer";
  if (target.kind === "person") {
    return canWork(target.id) ? { kind: "person", id: target.id } : null;
  }
  if (
    !key ||
    key.id !== target.keyId ||
    key.revokedAt ||
    !canWork(key.holderId) ||
    !key.scopes.includes("record") ||
    (key.projectIds !== null && !key.projectIds.includes(project.id))
  ) {
    return null;
  }
  return {
    kind: "agent",
    keyId: key.id,
    holderId: key.holderId,
    label: key.label,
  };
}

/** The owner a rule's ask goes to with no route: who turned it on, if they own it, else the first owner. */
export function ownerFor(
  project: Pick<RecordProject, "members">,
  turnedOnBy: string,
): string | null {
  if (project.members[turnedOnBy] === "owner") {
    return turnedOnBy;
  }
  return (
    Object.keys(project.members)
      .filter((uid) => project.members[uid] === "owner")
      .sort()[0] ?? null
  );
}

/** Whether an open handoff already holds this rule's key. */
export function openRuleAsk(
  open: readonly Handoff[],
  key: string,
): Handoff | undefined {
  return open.find((handoff) => handoff.open && handoff.rule?.key === key);
}

/** Who a handoff waits on, named for the waited rule's move. */
export function waitedOnName(
  to: HandoffParty,
  people: Readonly<Record<string, { readonly name: string } | undefined>>,
): string {
  if (to.kind === "outside") {
    return to.name;
  }
  if (to.kind === "agent") {
    return `agent "${to.label}"`;
  }
  return people[to.id]?.name ?? "someone";
}

/** Rule actions one project has taken today, and when each key last opened. */
export interface RuleRuns {
  readonly day: string;
  readonly count: number;
  readonly last: Readonly<Record<string, string>>;
}

export function dayOf(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Today's count, starting over on a new day. */
export function runsToday(runs: RuleRuns | null, now: Date): RuleRuns {
  return runs && runs.day === dayOf(now)
    ? runs
    : { day: dayOf(now), count: 0, last: runs?.last ?? {} };
}
