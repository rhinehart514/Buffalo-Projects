import { createHash } from "node:crypto";

import {
  checkDataSchema,
  EVENT_DATA_SCHEMAS,
  EVENT_KIND_RULES,
  measureDataSchema,
  namedDataSchema,
  orderDataSchema,
  severityDataSchema,
  taskDataSchema,
  type Actor,
  type AgentLevel,
  type Assignee,
  type AgentScope,
  type EventInput,
  type LoopAction,
  type RecordEvent,
  type RecordLoop,
  type RecordProject,
  type RecordSource,
  type Severity,
  type SourceKind,
} from "@buffalo/schema";

import { checkName } from "./contracts";

/**
 * Pure rules for the project record. Storage lives in store.ts; nothing here
 * reads the clock except through arguments, so every rule is testable.
 */

export class RecordRuleBroken extends Error {
  constructor(
    readonly code: "forbidden" | "invalid" | "conflict" | "not-found" | "taken",
    message: string,
  ) {
    super(message);
  }
}

export type RecordAction =
  | "read"
  | "record"
  | "loops"
  | "sources"
  | "manage"
  | "members"
  | "publish";

/** The credential behind an Actor. A person has none. */
export interface ActorGrant {
  readonly actor: Actor;
  /** The person whose access an agent borrows; the person themselves otherwise. */
  readonly principalId: string;
  readonly scopes: readonly AgentScope[] | "person";
  readonly projectIds: readonly string[] | null;
}

const ACTION_SCOPE: Readonly<Record<RecordAction, AgentScope | null>> = {
  read: "read",
  record: "record",
  loops: "loops",
  sources: "sources",
  manage: "manage",
  // Membership and publishing are a person's acts, never a key's.
  members: null,
  publish: null,
};

const LEVELS: readonly AgentLevel[] = ["watch", "report", "work", "act"];

/** The least an agent's level must be for each action on a project. */
const ACTION_LEVEL: Readonly<Record<RecordAction, AgentLevel | null>> = {
  read: "watch",
  record: "report",
  sources: "report",
  loops: "report",
  manage: "act",
  members: null,
  publish: null,
};

export const LEVEL_WORD: Readonly<Record<AgentLevel, string>> = {
  watch: "watch",
  report: "report",
  work: "work",
  act: "act",
};

/** How far this agent may go on this project; null for anyone who isn't an agent. */
export function agentLevelOn(
  project: Pick<RecordProject, "agents">,
  actor: Actor,
): AgentLevel | null {
  if (actor.kind !== "agent") {
    return null;
  }
  return project.agents.people[actor.holderId] ?? project.agents.level;
}

export function levelAtLeast(level: AgentLevel, need: AgentLevel): boolean {
  return LEVELS.indexOf(level) >= LEVELS.indexOf(need);
}

function requireLevel(
  project: Pick<RecordProject, "agents">,
  actor: Actor,
  need: AgentLevel,
): void {
  const level = agentLevelOn(project, actor);
  if (level !== null && !levelAtLeast(level, need)) {
    throw new RecordRuleBroken(
      "forbidden",
      `Agents may only ${LEVEL_WORD[level]} on this project; this needs ${LEVEL_WORD[need]}`,
    );
  }
}

/** Is this agent the one an item was handed to (or one of that person's agents)? */
export function isAssignedTo(
  assignee: Assignee | null | undefined,
  actor: Actor,
): boolean {
  if (!assignee) {
    return false;
  }
  if (actor.kind === "person") {
    return assignee.holderId === actor.id;
  }
  if (actor.kind !== "agent") {
    return false;
  }
  return (
    assignee.holderId === actor.holderId &&
    (assignee.label === null || assignee.label === actor.label)
  );
}

/**
 * What an agent may do to one open item. Its own reports, and anything handed
 * to it, need only Report; anyone else's work needs Work.
 */
export function authorizeLoopAction(
  project: Pick<RecordProject, "agents">,
  actor: Actor,
  loop: RecordLoop,
  action: LoopAction["action"],
): void {
  if (actor.kind !== "agent") {
    return;
  }
  const own =
    sameActor(loop.openedBy, actor) || isAssignedTo(loop.assignee, actor);
  if (action === "assign" || !own) {
    requireLevel(project, actor, "work");
  }
}

/** The one authorization rule for private project data. */
export function authorize(
  grant: ActorGrant,
  project: Pick<RecordProject, "id" | "members" | "agents">,
  action: RecordAction,
): void {
  const role = project.members[grant.principalId];
  if (!role) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  if (grant.scopes !== "person") {
    const scope = ACTION_SCOPE[action];
    if (scope === null || !grant.scopes.includes(scope)) {
      throw new RecordRuleBroken("forbidden", `This key cannot ${action}`);
    }
    if (grant.projectIds !== null && !grant.projectIds.includes(project.id)) {
      throw new RecordRuleBroken("not-found", "Project is unavailable");
    }
  }
  if (role === "viewer" && action !== "read") {
    throw new RecordRuleBroken("forbidden", "Viewers can only read");
  }
  const need = ACTION_LEVEL[action];
  if (need) {
    requireLevel(project, grant.actor, need);
  }
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * One stable key per real thing, so a repo or device can belong to exactly
 * one Project. Case, scheme, "www." and ".git" never make a second identity.
 */
export function sourceKey(kind: SourceKind, ref: string): string {
  const raw = ref.trim();
  const lower = raw.toLowerCase();
  if (kind === "repo") {
    const match =
      /^(?:https?:\/\/|ssh:\/\/)?(?:git@)?(?:www\.)?(github\.com|gitlab\.com|bitbucket\.org)[/:]([^/\s]+)\/([^/\s#?]+?)(?:\.git)?\/?(?:[#?].*)?$/u.exec(
        lower,
      ) ?? /^()([^/\s:]+)\/([^/\s]+?)(?:\.git)?$/u.exec(lower);
    if (!match) {
      throw new RecordRuleBroken(
        "invalid",
        "Use owner/name or a repository URL",
      );
    }
    return `repo:${match[1] || "github.com"}/${match[2]}/${match[3]}`;
  }
  if (kind === "site") {
    let host: string;
    try {
      host = new URL(/^https?:\/\//u.test(lower) ? lower : `https://${lower}`)
        .hostname;
    } catch {
      throw new RecordRuleBroken("invalid", "Use a domain or URL");
    }
    return `site:${host.replace(/^www\./u, "")}`;
  }
  if (lower.length === 0 || lower.length > 280) {
    throw new RecordRuleBroken("invalid", "Use a shorter reference");
  }
  return `${kind}:${lower.replace(/\s+/gu, " ")}`;
}

/** Whose retries collapse together: a person, an agent by holder and name, a source, a job. */
function actorNamespace(actor: Actor): string {
  switch (actor.kind) {
    case "person":
      return `person:${actor.id}`;
    case "agent":
      // Holder and name, not the key: a rotated key retries onto the same ids.
      return `agent:${actor.holderId}:${actor.label.trim().toLowerCase()}`;
    case "source":
      return `source:${actor.sourceId}`;
    default:
      return `system:${actor.job}`;
  }
}

/** Retrying the same clientId from the same actor always lands on one id. */
export function storedEventId(
  projectId: string,
  actor: Actor,
  clientId: string,
): string {
  return sha256(`${projectId}\n${actorNamespace(actor)}\n${clientId}`).slice(
    0,
    40,
  );
}

export function contentHash(input: EventInput): string {
  const canonical = JSON.stringify([
    input.kind,
    input.title,
    input.body ?? null,
    input.at ?? null,
    input.sourceId ?? null,
    input.resolves ?? null,
    input.url ?? null,
    input.data ?? null,
  ]);
  return sha256(canonical);
}

/** The old account key (`bp_`) as an actor: one unlabeled agent per person. */
export function accountKeyActor(uid: string): Actor {
  return {
    kind: "agent",
    keyId: `legacy${uid.slice(0, 20)}`,
    holderId: uid,
    label: "Account key",
  };
}

export function holderOf(actor: Actor): string | null {
  if (actor.kind === "person") {
    return actor.id;
  }
  if (actor.kind === "agent") {
    return actor.holderId;
  }
  return null;
}

export interface EventPlan {
  readonly event: RecordEvent;
  readonly opens: RecordLoop | null;
  /** A loop this event closes, with the closing actor. */
  readonly closes: { readonly loopId: string } | null;
}

/**
 * Decide what one event does. Kinds share storage but not behavior: who may
 * write it, what it opens or closes, and whether a newer one replaces it.
 */
export function planEvent(input: {
  readonly projectId: string;
  readonly actor: Actor;
  readonly event: EventInput;
  readonly now: Date;
  readonly sources: ReadonlyMap<string, RecordSource>;
  readonly resolvable: RecordLoop | null;
}): EventPlan {
  const { actor, event, now } = input;
  const rule = EVENT_KIND_RULES[event.kind];
  if (rule.internal) {
    throw new RecordRuleBroken(
      "invalid",
      `${event.kind} events are written by the record itself`,
    );
  }
  if (!rule.writers.includes(actor.kind)) {
    throw new RecordRuleBroken(
      "forbidden",
      `A ${actor.kind} cannot record a ${event.kind}`,
    );
  }
  if (event.sourceId && !input.sources.has(event.sourceId)) {
    throw new RecordRuleBroken(
      "invalid",
      "That source is not attached to this project",
    );
  }
  const dataSchema = EVENT_DATA_SCHEMAS[event.kind];
  if (!dataSchema && event.data !== undefined) {
    throw new RecordRuleBroken("invalid", `${event.kind} carries no data`);
  }
  const parsed = dataSchema?.safeParse(event.data);
  if (parsed && !parsed.success) {
    throw new RecordRuleBroken(
      "invalid",
      `${event.kind} needs its data fields`,
    );
  }
  const data = parsed?.data ?? null;
  const at = event.at ? new Date(event.at) : now;
  if (at.getTime() > now.getTime() + 5 * 60_000) {
    throw new RecordRuleBroken(
      "invalid",
      "An event cannot be dated in the future",
    );
  }
  const id = storedEventId(input.projectId, actor, event.clientId);
  const name = namedDataSchema.safeParse(data).data?.name ?? "";
  const supersedeKey = rule.supersedes
    ? `${event.kind}|${event.sourceId ?? ""}|${name || actorNamespace(actor)}`
    : null;

  // An agent's decision is a proposal a person must close.
  const opensRule =
    event.kind === "decision" && actor.kind !== "person"
      ? { kind: "decision" as const, needs: "person" as const }
      : (rule.opens ?? null);

  let closes: EventPlan["closes"] = null;
  if (event.resolves) {
    const loop = input.resolvable;
    if (!loop || loop.state === "closed") {
      throw new RecordRuleBroken(
        "conflict",
        "That loop is already closed or missing",
      );
    }
    if (event.kind !== "decision" && event.kind !== "note") {
      throw new RecordRuleBroken(
        "invalid",
        "Only a decision or note can resolve a loop",
      );
    }
    if (loop.needs === "person" && actor.kind !== "person") {
      throw new RecordRuleBroken(
        "forbidden",
        "Only a person can resolve this loop",
      );
    }
    closes = { loopId: loop.id };
  }

  const stored: RecordEvent = {
    id,
    projectId: input.projectId,
    kind: event.kind,
    title: event.title,
    body: event.body ?? null,
    at: at.toISOString(),
    recordedAt: now.toISOString(),
    actor,
    holderId: holderOf(actor),
    sourceId: event.sourceId ?? null,
    url: event.url ?? null,
    data,
    contentHash: contentHash(event),
    supersedeKey,
    loopId: opensRule ? id : (closes?.loopId ?? null),
    expiresAt: rule.ttlMinutes
      ? new Date(now.getTime() + rule.ttlMinutes * 60_000).toISOString()
      : null,
    published: false,
  };
  const opens: RecordLoop | null = opensRule
    ? {
        id,
        projectId: input.projectId,
        kind: opensRule.kind,
        needs: opensRule.needs,
        title: event.title,
        state: "open",
        openedBy: actor,
        openedAt: stored.recordedAt,
        openEventId: id,
        claim: null,
        outcome: null,
        closedBy: null,
        closedAt: null,
        evidence: [],
        revision: 1,
      }
    : null;
  // The loop keeps a severity, a run and a hand only when the event gave them.
  const severity = severityDataSchema.safeParse(data).data?.severity;
  if (opens && severity) {
    opens.severity = severity;
  }
  const task =
    event.kind === "task" ? taskDataSchema.safeParse(data).data : null;
  if (opens && task?.severity) {
    opens.severity = task.severity;
  }
  if (opens && task?.run) {
    opens.run = task.run;
  }
  if (opens && task?.assignee) {
    opens.assignee = task.assignee;
  }
  return { event: stored, opens, closes };
}

function sameActor(left: Actor, right: Actor): boolean {
  return actorNamespace(left) === actorNamespace(right);
}

/** A lease, not an assignment: it lapses on its own. */
export function claimLoop(
  loop: RecordLoop,
  actor: Actor,
  now: Date,
  minutes: number,
): RecordLoop {
  if (loop.state === "closed") {
    throw new RecordRuleBroken("conflict", "This loop is closed");
  }
  if (loop.needs === "person" && actor.kind !== "person") {
    throw new RecordRuleBroken("forbidden", "Only a person can take this loop");
  }
  // Handed to someone: only they (or a person) take it.
  if (
    loop.assignee &&
    actor.kind !== "person" &&
    !isAssignedTo(loop.assignee, actor)
  ) {
    throw new RecordRuleBroken("taken", "This was handed to someone else");
  }
  const held = loop.claim && Date.parse(loop.claim.until) > now.getTime();
  if (held && loop.claim && !sameActor(loop.claim.actor, actor)) {
    throw new RecordRuleBroken("taken", "Someone else holds this loop");
  }
  return {
    ...loop,
    state: "claimed",
    claim: {
      actor,
      until: new Date(now.getTime() + minutes * 60_000).toISOString(),
    },
    revision: loop.revision + 1,
  };
}

export function releaseLoop(
  loop: RecordLoop,
  actor: Actor,
  now: Date,
): RecordLoop {
  const held = loop.claim && Date.parse(loop.claim.until) > now.getTime();
  if (
    loop.state !== "claimed" ||
    !loop.claim ||
    (held && !sameActor(loop.claim.actor, actor))
  ) {
    throw new RecordRuleBroken("conflict", "You do not hold this loop");
  }
  return { ...loop, state: "open", claim: null, revision: loop.revision + 1 };
}

/** Hand an open item to a person or one of their agents, or take it back (null). */
export function assignLoop(loop: RecordLoop, to: Assignee | null): RecordLoop {
  if (loop.state === "closed") {
    throw new RecordRuleBroken("conflict", "This loop is closed");
  }
  if (loop.needs === "person" && to?.label) {
    throw new RecordRuleBroken(
      "invalid",
      "Only a person can answer this; hand it to a person",
    );
  }
  return {
    ...loop,
    assignee: to,
    // A new hand starts fresh: an old lease never blocks it.
    state: "open",
    claim: null,
    revision: loop.revision + 1,
  };
}

/**
 * Closing needs the claim, or no live claim at all. A person who owns the
 * Project can always close; a person-only loop never closes from a key.
 */
export function closeLoop(
  loop: RecordLoop,
  actor: Actor,
  now: Date,
  outcome: "done" | "dropped",
  evidence: readonly string[],
): RecordLoop {
  if (loop.state === "closed") {
    throw new RecordRuleBroken("conflict", "This loop is already closed");
  }
  if (loop.needs === "person" && actor.kind !== "person") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a person can close this loop",
    );
  }
  const held = loop.claim && Date.parse(loop.claim.until) > now.getTime();
  if (
    held &&
    loop.claim &&
    !sameActor(loop.claim.actor, actor) &&
    actor.kind !== "person"
  ) {
    throw new RecordRuleBroken("taken", "Someone else holds this loop");
  }
  return {
    ...loop,
    state: "closed",
    outcome,
    closedBy: actor,
    closedAt: now.toISOString(),
    claim: null,
    evidence: [...new Set([...loop.evidence, ...evidence])].slice(0, 20),
    revision: loop.revision + 1,
  };
}

/** Owners are equal. The last owner cannot leave without someone taking over. */
export function changeMembers(
  project: Pick<RecordProject, "members">,
  change: {
    readonly add?: Readonly<Record<string, "owner" | "viewer">>;
    readonly remove?: readonly string[];
  },
): RecordProject["members"] {
  const next = { ...project.members, ...change.add };
  for (const uid of change.remove ?? []) {
    delete next[uid];
  }
  if (!Object.values(next).includes("owner")) {
    throw new RecordRuleBroken(
      "conflict",
      "A project keeps at least one owner",
    );
  }
  if (Object.keys(next).length > 20) {
    throw new RecordRuleBroken("invalid", "A project has at most 20 people");
  }
  return next;
}

/**
 * When an account goes, it leaves every Project. A Project left with no owner
 * becomes private and archived, never deleted out from under anyone else.
 */
export function withoutPerson(
  project: RecordProject,
  uid: string,
): RecordProject | null {
  if (!project.members[uid]) {
    return null;
  }
  const members = { ...project.members };
  delete members[uid];
  const owners = Object.values(members).filter((role) => role === "owner");
  if (Object.keys(members).length === 0) {
    return null;
  }
  const kept = { ...project, members, memberIds: Object.keys(members) };
  return owners.length === 0
    ? { ...kept, status: "archived", visibility: "private" }
    : kept;
}

export type Stage = "idea" | "building" | "live" | "used" | "paid";
const STAGE_ORDER: readonly Stage[] = [
  "idea",
  "building",
  "live",
  "used",
  "paid",
];

export interface ProjectState {
  readonly stage: Stage;
  readonly publicStage: Stage;
  readonly lastMovementAt: string | null;
  readonly quiet: boolean;
  readonly measures: readonly {
    name: string;
    value: number;
    unit: string;
    target: number | null;
    at: string;
  }[];
  readonly failingChecks: readonly {
    name: string;
    at: string;
    sourceId: string | null;
  }[];
  readonly open: {
    readonly any: number;
    readonly person: number;
    readonly claimed: number;
  };
  readonly attention: readonly AttentionItem[];
  readonly activeAgents: readonly {
    label: string;
    holderId: string;
    at: string;
  }[];
  /** The newest result of every check, by name: real ones and opinions. */
  readonly checks: readonly {
    name: string;
    result: "pass" | "warn" | "fail";
    simulated: boolean;
    title: string;
    at: string;
  }[];
  /** Open findings and tasks by severity; `unrated` when nobody said. */
  readonly openBySeverity: Readonly<Record<Severity | "unrated", number>>;
  /** The newest open task: what the project does next, and who has it. */
  readonly next: {
    title: string;
    loopId: string;
    claimedBy: Actor | null;
  } | null;
  /** Things recorded on each of the last 14 days, oldest first. */
  readonly activity: readonly number[];
  /** Work opened and closed on each of the last 14 days, oldest first. */
  readonly flow: {
    readonly opened: readonly number[];
    readonly closed: readonly number[];
  };
  /** Open items handed to someone, and to whom. */
  readonly assigned: readonly {
    loopId: string;
    title: string;
    holderId: string;
    label: string | null;
    run: string | null;
  }[];
  readonly sources: readonly { kind: SourceKind; label: string }[];
}

export interface AttentionItem {
  readonly why: "needs-person" | "unclaimed" | "failing" | "quiet";
  readonly title: string;
  readonly loopId: string | null;
  readonly since: string;
}

const DAY = 86_400_000;
const MOVEMENT_KINDS = new Set([
  "commit",
  "release",
  "deploy",
  "order",
  "reading",
  "decision",
  "note",
]);

function stageFrom(
  events: readonly RecordEvent[],
  sources: readonly RecordSource[],
): Stage {
  let stage: Stage = "idea";
  const raise = (next: Stage) => {
    if (STAGE_ORDER.indexOf(next) > STAGE_ORDER.indexOf(stage)) {
      stage = next;
    }
  };
  if (
    sources.some((source) => source.kind === "repo") ||
    events.some((e) => e.kind === "commit")
  ) {
    raise("building");
  }
  for (const event of events) {
    if (event.kind === "deploy" || event.kind === "release") {
      raise("live");
    }
    if (event.kind === "reading") {
      raise("live");
    }
    // A real check that passed against an attached site: it answers in public.
    if (event.kind === "check" && sources.some((s) => s.kind === "site")) {
      const check = checkDataSchema.safeParse(event.data).data;
      if (check?.result === "pass" && !check.simulated) {
        raise("live");
      }
    }
    if (event.kind === "measure") {
      const data = measureDataSchema.safeParse(event.data).data;
      if (
        data &&
        /^(users?|customers?|installs?|units in field)$/iu.test(data.name) &&
        data.value > 0
      ) {
        raise("used");
      }
    }
    if (event.kind === "order") {
      const data = orderDataSchema.safeParse(event.data).data;
      if (data?.live && data.amount > 0) {
        raise("paid");
      }
    }
  }
  return stage;
}

/**
 * Everything a person or agent needs to understand a Project at a glance,
 * computed from sources, recent events and open loops. Stores nothing.
 */
export function foldState(input: {
  readonly project: RecordProject;
  readonly sources: readonly RecordSource[];
  readonly events: readonly RecordEvent[];
  readonly openLoops: readonly RecordLoop[];
  readonly now: Date;
}): ProjectState {
  const { now } = input;
  const live = input.events.filter(
    (event) => !event.expiresAt || Date.parse(event.expiresAt) > now.getTime(),
  );
  const latest = new Map<string, RecordEvent>();
  const plain: RecordEvent[] = [];
  for (const event of live) {
    if (event.supersedeKey) {
      const held = latest.get(event.supersedeKey);
      if (!held || held.at < event.at) {
        latest.set(event.supersedeKey, event);
      }
    } else {
      plain.push(event);
    }
  }
  const current = [...plain, ...latest.values()];
  const publicSources = new Set(
    input.sources.filter((s) => s.countsPublicly).map((s) => s.id),
  );
  const stage = stageFrom(current, input.sources);
  const publicStage = stageFrom(
    current.filter((e) => e.sourceId !== null && publicSources.has(e.sourceId)),
    input.sources.filter((s) => s.countsPublicly),
  );
  const movement =
    current
      .filter((e) => MOVEMENT_KINDS.has(e.kind))
      .map((e) => e.at)
      .sort()
      .at(-1) ?? null;
  const quiet =
    input.project.status === "active" &&
    (movement === null
      ? Date.parse(input.project.createdAt) < now.getTime() - 14 * DAY
      : Date.parse(movement) < now.getTime() - 14 * DAY);
  const measures = current
    .flatMap((e) => {
      const d =
        e.kind === "measure" ? measureDataSchema.safeParse(e.data).data : null;
      return d
        ? [
            {
              name: d.name,
              value: d.value,
              unit: d.unit,
              target: d.target ?? null,
              at: e.at,
            },
          ]
        : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const failingChecks = current.flatMap((e) => {
    const check =
      e.kind === "check" ? checkDataSchema.safeParse(e.data).data : null;
    // A simulated check is an opinion (a model's board or buyer panel), never an alarm.
    return check?.result === "fail" && !check.simulated
      ? [{ name: check.name, at: e.at, sourceId: e.sourceId }]
      : [];
  });
  const isHeld = (loop: RecordLoop) =>
    loop.state === "claimed" &&
    loop.claim !== null &&
    Date.parse(loop.claim.until) > now.getTime();
  const open = {
    any: input.openLoops.filter((l) => l.needs === "any" && !isHeld(l)).length,
    person: input.openLoops.filter((l) => l.needs === "person").length,
    claimed: input.openLoops.filter(isHeld).length,
  };
  const attention: AttentionItem[] = [];
  for (const loop of input.openLoops) {
    if (loop.needs === "person") {
      attention.push({
        why: "needs-person",
        title: loop.title,
        loopId: loop.id,
        since: loop.openedAt,
      });
    } else if (
      // Agents raise far more than people should read: only serious work
      // nobody has picked up in a day reaches a person.
      (loop.severity === "critical" || loop.severity === "high") &&
      !isHeld(loop) &&
      Date.parse(loop.openedAt) < now.getTime() - DAY
    ) {
      attention.push({
        why: "unclaimed",
        title: loop.title,
        loopId: loop.id,
        since: loop.openedAt,
      });
    }
  }
  for (const check of failingChecks) {
    attention.push({
      why: "failing",
      title: `${checkName(check.name)} check is failing`,
      loopId: null,
      since: check.at,
    });
  }
  if (quiet) {
    attention.push({
      why: "quiet",
      title: "Nothing has moved in two weeks",
      loopId: null,
      since: movement ?? input.project.createdAt,
    });
  }
  attention.sort((a, b) => a.since.localeCompare(b.since));
  const agents = new Map<
    string,
    { label: string; holderId: string; at: string }
  >();
  for (const event of live) {
    if (
      event.actor.kind === "agent" &&
      Date.parse(event.recordedAt) > now.getTime() - DAY
    ) {
      const held = agents.get(event.actor.keyId);
      if (!held || held.at < event.recordedAt) {
        agents.set(event.actor.keyId, {
          label: event.actor.label,
          holderId: event.actor.holderId,
          at: event.recordedAt,
        });
      }
    }
  }
  const checks = current
    .flatMap((e) => {
      const check =
        e.kind === "check" ? checkDataSchema.safeParse(e.data).data : null;
      return check
        ? [
            {
              name: check.name,
              result: check.result,
              simulated: check.simulated,
              title: e.title,
              at: e.at,
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        Number(a.simulated) - Number(b.simulated) ||
        a.name.localeCompare(b.name),
    );
  const openBySeverity: Record<Severity | "unrated", number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    unrated: 0,
  };
  for (const loop of input.openLoops) {
    // A skill run's share is a job for its runner, not the project's open work.
    if ((loop.kind === "finding" || loop.kind === "task") && !loop.run) {
      openBySeverity[loop.severity ?? "unrated"] += 1;
    }
  }
  // A skill run's task is machine work, never the project's next step.
  const nextTask = input.openLoops
    .filter((loop) => loop.kind === "task" && !loop.run)
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt))[0];
  const today = Math.floor(now.getTime() / DAY);
  const perDay = new Map<number, number>();
  for (const event of live) {
    if (EVENT_KIND_RULES[event.kind].internal || event.kind === "focus") {
      continue;
    }
    const daysAgo = today - Math.floor(Date.parse(event.at) / DAY);
    perDay.set(daysAgo, (perDay.get(daysAgo) ?? 0) + 1);
  }
  const activity = Array.from(
    { length: 14 },
    (_, index) => perDay.get(13 - index) ?? 0,
  );
  const openedPerDay = new Map<number, number>();
  const closedPerDay = new Map<number, number>();
  for (const event of live) {
    const daysAgo = today - Math.floor(Date.parse(event.recordedAt) / DAY);
    if (event.loopId === event.id) {
      openedPerDay.set(daysAgo, (openedPerDay.get(daysAgo) ?? 0) + 1);
    } else if (event.kind === "loop" && event.title.startsWith("Closed")) {
      closedPerDay.set(daysAgo, (closedPerDay.get(daysAgo) ?? 0) + 1);
    }
  }
  const flow = {
    opened: Array.from({ length: 14 }, (_, i) => openedPerDay.get(13 - i) ?? 0),
    closed: Array.from({ length: 14 }, (_, i) => closedPerDay.get(13 - i) ?? 0),
  };
  const assigned = input.openLoops.flatMap((loop) =>
    loop.assignee
      ? [
          {
            loopId: loop.id,
            title: loop.title,
            holderId: loop.assignee.holderId,
            label: loop.assignee.label,
            run: loop.run?.skill ?? null,
          },
        ]
      : [],
  );
  return {
    checks,
    openBySeverity,
    next: nextTask
      ? {
          title: nextTask.title,
          loopId: nextTask.id,
          claimedBy: isHeld(nextTask) ? (nextTask.claim?.actor ?? null) : null,
        }
      : null,
    activity,
    flow,
    assigned,
    sources: input.sources.map((s) => ({ kind: s.kind, label: s.label })),
    stage,
    publicStage,
    lastMovementAt: movement,
    quiet,
    measures,
    failingChecks,
    open,
    attention,
    activeAgents: [...agents.values()].sort((a, b) => b.at.localeCompare(a.at)),
  };
}

/** What the world may see: only published events, only from a public Project. */
export function publicView(input: {
  readonly project: RecordProject;
  readonly state: ProjectState;
  readonly events: readonly RecordEvent[];
}) {
  if (input.project.visibility !== "public") {
    return null;
  }
  return {
    id: input.project.id,
    name: input.project.name,
    line: input.project.line,
    stage: input.state.publicStage,
    updates: input.events
      .filter(
        (event) => event.published && EVENT_KIND_RULES[event.kind].publishable,
      )
      .map((event) => ({
        kind: event.kind,
        title: event.title,
        at: event.at,
        url: event.url,
      })),
  };
}

/** One day of a project, kept so trends are recorded, not reconstructed. */
export interface TrendDay {
  readonly day: string;
  readonly stage: number;
  readonly open: number;
  readonly serious: number;
  readonly opened: number;
  readonly closed: number;
  readonly pass: number;
  readonly checks: number;
  readonly activity: number;
}

/** How many days of trend a project keeps. */
export const TREND_DAYS = 120;

/**
 * Today's line written over the last one for today, older days kept as they
 * were. A quiet day has no line; readers carry the day before forward.
 */
export function trendWith(
  before: readonly TrendDay[],
  state: ProjectState,
  now: Date,
): TrendDay[] {
  const day = now.toISOString().slice(0, 10);
  const real = state.checks.filter((check) => !check.simulated);
  const by = state.openBySeverity;
  const line: TrendDay = {
    day,
    stage: STAGE_ORDER.indexOf(state.stage),
    open: Object.values(by).reduce((a, b) => a + b, 0),
    serious: by.critical + by.high,
    opened: state.flow.opened.at(-1) ?? 0,
    closed: state.flow.closed.at(-1) ?? 0,
    pass: real.filter((check) => check.result === "pass").length,
    checks: real.length,
    activity: state.activity.at(-1) ?? 0,
  };
  return [...before.filter((d) => d.day !== day), line]
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(-TREND_DAYS);
}
