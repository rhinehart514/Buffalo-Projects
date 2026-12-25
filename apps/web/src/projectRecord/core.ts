import { createHash } from "node:crypto";

import {
  checkDataSchema,
  EVENT_DATA_SCHEMAS,
  EVENT_KIND_RULES,
  measureDataSchema,
  namedDataSchema,
  RECORD_BRIEF_LIMITS,
  type Actor,
  type BriefOp,
  type BriefSection,
  companyKeyOf,
  parseCompanyLine,
  PROJECT_HEADINGS,
  type RecordBrief,
  type RecordStage,
  type AgentScope,
  type EventInput,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  type SourceKind,
  sourceKindsWhere,
} from "@buffalo/schema";

import { checkName } from "./contracts";
import {
  nextStageOf,
  STAGE_ORDER,
  STAGE_RULES,
  type NextStage,
} from "./nextStage";

import { DAY_MS } from "@/time/duration";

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
  | "sources"
  | "manage"
  | "members"
  | "publish";

/**
 * The record is open to every signed-in builder. The old PROJECT_RECORD_OPEN
 * and PROJECT_RECORD_BUILDER_IDS gate is gone; only a real account id passes.
 * Lives here so a scheduled repeat checks the same rule a request does.
 */
export function projectRecordEnabledFor(uid: string): boolean {
  return uid.length > 0;
}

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
  sources: "sources",
  manage: "manage",
  // Membership and publishing are a person's acts, never a key's.
  members: null,
  publish: null,
};

/** The one authorization rule for private project data. */
export function authorize(
  grant: ActorGrant,
  project: Pick<RecordProject, "id" | "members">,
  action: RecordAction,
): void {
  const role = Object.hasOwn(project.members, grant.principalId)
    ? project.members[grant.principalId]
    : undefined;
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
  if (role === "contributor" && action !== "read" && action !== "record") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only an owner can change project settings",
    );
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
    // Where `resolves` was before 12/12: a retry still hashes the same.
    null,
    input.url ?? null,
    input.data ?? null,
  ]);
  return sha256(canonical);
}

/** The id the old account key acts under; no key document has it. */
export function accountKeyId(uid: string): string {
  return `legacy${uid.slice(0, 20)}`;
}

/** The old account key (`bp_`) as an actor: one unlabeled agent per person. */
export function accountKeyActor(uid: string): Actor {
  return {
    kind: "agent",
    keyId: accountKeyId(uid),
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

/**
 * Decide what one event is. Kinds share storage but not behavior: who may
 * write it, and whether a newer one replaces it.
 */
export function planEvent(input: {
  readonly projectId: string;
  readonly actor: Actor;
  readonly event: EventInput;
  readonly now: Date;
  readonly sources: ReadonlyMap<string, RecordSource>;
}): RecordEvent {
  const { actor, event, now } = input;
  const rule = EVENT_KIND_RULES[event.kind];
  if (rule.retired) {
    throw new RecordRuleBroken("invalid", rule.retired);
  }
  if (rule.internal) {
    throw new RecordRuleBroken(
      "invalid",
      `${event.kind} events are written by the record itself`,
    );
  }
  if (!rule.writers.includes(actor.kind)) {
    throw new RecordRuleBroken(
      "forbidden",
      actor.kind === "agent" && rule.writers.includes("person")
        ? `Only a person records a ${event.kind}; record a note instead`
        : `A ${actor.kind} cannot record a ${event.kind}`,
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
    // Name every field that is wrong, so a caller fixes it in one retry.
    const problems = parsed.error.issues
      .slice(0, 4)
      .map((issue) =>
        issue.path.length
          ? `${issue.path.join(".")}: ${issue.message}`
          : issue.message,
      )
      .join("; ");
    throw new RecordRuleBroken(
      "invalid",
      `${event.kind} needs its data fields (${problems})`,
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
    loopId: null,
    expiresAt: rule.ttlMinutes
      ? new Date(now.getTime() + rule.ttlMinutes * 60_000).toISOString()
      : null,
    published: false,
  };
  return stored;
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

export type Stage = RecordStage;

export {
  nextStageOf,
  releaseCounts,
  STAGE_ORDER,
  type NextStage,
  type NextStageItem,
} from "./nextStage";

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
  /** Things recorded on each of the last 14 days, oldest first. */
  readonly activity: readonly number[];
  readonly sources: readonly { kind: SourceKind; label: string }[];
  /** What stands between this project and its next stage. */
  readonly nextStage: NextStage | null;
}

/** What needs a person's eye: a real check failing, or nothing moving. */
export interface AttentionItem {
  readonly why: "failing" | "quiet";
  readonly title: string;
  readonly since: string;
}

const MOVEMENT_KINDS = new Set([
  "commit",
  "release",
  "deploy",
  "order",
  "reading",
  "decision",
  "note",
]);

/** Kinds read from an outside service's public pages, each one's evidence counted as work done. */
export const OUTSIDE_KINDS = sourceKindsWhere(
  ({ readBy }) => readBy === "page",
);

/** How a recognized address is read; null when its service refuses automated reads (refused at paste). */
export type PublicReader =
  | "youtube"
  | "feed"
  | "podcast"
  | "shopify"
  | "npm"
  | "pypi"
  | "huggingface"
  | "luma"
  | "meetup"
  | "kickstarter";

/** The Stage evidence reaches: what foldState and a no-account reading both use. */
export function stageFrom(
  events: readonly RecordEvent[],
  sources: readonly RecordSource[],
): Stage {
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  let stage: Stage = "idea";
  for (const rule of STAGE_RULES) {
    if (
      STAGE_ORDER.indexOf(rule.to) > STAGE_ORDER.indexOf(stage) &&
      events.some((event) =>
        rule.counts(
          event,
          event.sourceId ? sourceById.get(event.sourceId) : undefined,
          sources,
        ),
      )
    ) {
      stage = rule.to;
    }
  }
  return stage;
}

/**
 * A waiting source nothing is read from: an outside service's page before its
 * code shows. A GitHub repository is read while it waits, so its own
 * people see its work the day they add it; only its address and what counts
 * for others wait on it being shown to be theirs.
 */
export function unread(source: Pick<RecordSource, "proof" | "kind">): boolean {
  return Boolean(source.proof) && source.kind !== "repo";
}

/** Whether what a source wrote may count for anyone but the project's own people. */
export function countsInPublic(
  source: Pick<RecordSource, "proof" | "countsPublicly">,
): boolean {
  return source.countsPublicly && !source.proof;
}

/**
 * Whether a source itself stands behind this event: the source's own adapter
 * wrote it. Anyone with access can set `sourceId` on a note or a typed
 * measure, so naming a source proves nothing; only who wrote it does.
 */
export function sourceStandsBehind(
  event: RecordEvent,
  source: RecordSource | null,
): "source" | "check" | null {
  if (!source?.countsPublicly || !readBySource(event, source)) {
    return null;
  }
  return event.kind === "check" ? "check" : "source";
}

/**
 * Whether this source's own reader wrote the event, whether or not it counts
 * on a public page: what a project's own charts read. A number a person or an
 * agent reports, even naming the source, is never this.
 */
export function readBySource(
  event: RecordEvent,
  source: RecordSource | null,
): boolean {
  const { actor } = event;
  return (
    source !== null &&
    event.sourceId === source.id &&
    actor.kind === "source" &&
    actor.sourceId === source.id
  );
}

/**
 * What a project's sources and events say, with nothing the clock changes:
 * true until something is recorded, so it can be kept (foldStore.ts).
 */
export interface FoldedFacts extends Pick<
  ProjectState,
  | "stage"
  | "publicStage"
  | "lastMovementAt"
  | "measures"
  | "failingChecks"
  | "checks"
  | "sources"
> {
  /** Things recorded, by UTC day number. */
  readonly days: readonly (readonly [day: number, things: number])[];
  /** When each agent was seen, newest first in a tie; `until` when what it wrote lapses. */
  readonly seen: readonly {
    readonly keyId: string;
    readonly label: string;
    readonly holderId: string;
    readonly at: string;
    readonly until: string | null;
  }[];
}

/**
 * Everything a person or agent needs to understand a Project at a glance,
 * computed from its sources and recent events. Stores nothing.
 */
export function foldState(input: {
  readonly project: RecordProject;
  readonly sources: readonly RecordSource[];
  readonly events: readonly RecordEvent[];
  readonly now: Date;
}): ProjectState {
  return stateAt(foldFacts(input), input.project, input.now);
}

/** The half of foldState that reads sources and events, and never the clock. */
export function foldFacts(input: {
  readonly sources: readonly RecordSource[];
  readonly events: readonly RecordEvent[];
}): FoldedFacts {
  const latest = new Map<string, RecordEvent>();
  const plain: RecordEvent[] = [];
  for (const event of input.events) {
    if (event.expiresAt) {
      // Only an agent's focus lapses, and only `seen` reads one.
      continue;
    }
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
  const sourceById = new Map(input.sources.map((s) => [s.id, s]));
  const publicSources = new Set(
    input.sources.filter(countsInPublic).map((s) => s.id),
  );
  const stage = stageFrom(current, input.sources);
  const publicStage = stageFrom(
    // Only what a public source itself wrote, or the record's own nightly
    // read of the site: anyone can name a source on a note or a typed number.
    current.filter(
      (e) =>
        e.sourceId !== null &&
        publicSources.has(e.sourceId) &&
        sourceStandsBehind(e, sourceById.get(e.sourceId) ?? null) !== null,
    ),
    input.sources.filter(countsInPublic),
  );
  const movement =
    current
      .filter((e) => MOVEMENT_KINDS.has(e.kind))
      .map((e) => e.at)
      .sort()
      .at(-1) ?? null;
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
  const days = new Map<number, number>();
  for (const event of input.events) {
    // Bookkeeping, an agent's cursor and history of retired kinds never count.
    const rule = EVENT_KIND_RULES[event.kind];
    if (rule.internal || rule.retired || event.kind === "focus") {
      continue;
    }
    const day = Math.floor(Date.parse(event.at) / DAY_MS);
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  const seen: FoldedFacts["seen"][number][] = [];
  for (const { actor, recordedAt: at, expiresAt: until } of input.events) {
    // One that another outlasts can never be the newest still standing.
    if (
      actor.kind === "agent" &&
      !seen.some(
        (held) =>
          held.keyId === actor.keyId &&
          held.at >= at &&
          (held.until === null || (until !== null && held.until >= until)),
      )
    ) {
      const { keyId, label, holderId } = actor;
      seen.push({ keyId, label, holderId, at, until });
    }
  }
  return {
    stage,
    publicStage,
    lastMovementAt: movement,
    measures,
    failingChecks,
    checks,
    sources: input.sources.map((s) => ({ kind: s.kind, label: s.label })),
    days: [...days],
    seen,
  };
}

/** A project's state at an instant: every label that moves with the clock is worked out here. */
export function stateAt(
  facts: FoldedFacts,
  project: RecordProject,
  now: Date,
): ProjectState {
  const { stage, failingChecks, lastMovementAt: movement } = facts;
  const quiet =
    project.status === "active" &&
    (movement === null
      ? Date.parse(project.createdAt) < now.getTime() - 14 * DAY_MS
      : Date.parse(movement) < now.getTime() - 14 * DAY_MS);
  const attention: AttentionItem[] = [];
  for (const check of failingChecks) {
    attention.push({
      why: "failing",
      title: `${checkName(check.name)} check is failing`,
      since: check.at,
    });
  }
  if (quiet) {
    attention.push({
      why: "quiet",
      title: "Nothing has moved in two weeks",
      since: movement ?? project.createdAt,
    });
  }
  attention.sort((a, b) => a.since.localeCompare(b.since));
  const agents = new Map<
    string,
    { label: string; holderId: string; at: string }
  >();
  for (const { keyId, label, holderId, at, until } of facts.seen) {
    if (
      Date.parse(at) > now.getTime() - DAY_MS &&
      (until === null || Date.parse(until) > now.getTime())
    ) {
      const held = agents.get(keyId);
      if (!held || held.at < at) {
        agents.set(keyId, { label, holderId, at });
      }
    }
  }
  const today = Math.floor(now.getTime() / DAY_MS);
  const days = new Map(facts.days);
  return {
    checks: facts.checks,
    activity: Array.from(
      { length: 14 },
      (_, index) => days.get(today - 13 + index) ?? 0,
    ),
    sources: facts.sources,
    nextStage: nextStageOf(project, stage, facts.sources),
    stage,
    publicStage: facts.publicStage,
    lastMovementAt: movement,
    quiet,
    measures: facts.measures,
    failingChecks,
    attention,
    activeAgents: [...agents.values()].sort((a, b) => b.at.localeCompare(a.at)),
  };
}

/** A company line must say one fact a program can use; the error names the format. */
function checkCompanyLine(section: BriefSection, text: string): void {
  if (section !== "company" || text === "") {
    return;
  }
  const parsed = parseCompanyLine(text);
  if (!parsed.ok) {
    throw new RecordRuleBroken("invalid", parsed.error);
  }
}

/** A heading line names one of the headings; the error lists them. */
function checkHeadingLine(section: BriefSection, text: string): void {
  if (section !== "heading" || text === "") {
    return;
  }
  if (!PROJECT_HEADINGS.some((heading) => heading === text)) {
    throw new RecordRuleBroken(
      "invalid",
      `Write where it's going as one of ${PROJECT_HEADINGS.join(", ")}.`,
    );
  }
}

/** One kept heading: a newer one replaces the older. */
function oneHeading(
  lines: RecordBrief["lines"],
  keptId: string,
): RecordBrief["lines"] {
  const kept = lines.find((line) => line.id === keptId);
  if (kept?.section !== "heading") {
    return lines;
  }
  return lines.filter(
    (line) =>
      line.id === keptId || line.section !== "heading" || line.state !== "kept",
  );
}

/** One kept company line per key: a newer place replaces the older one. */
function oneLinePerCompanyKey(
  lines: RecordBrief["lines"],
  keptId: string,
): RecordBrief["lines"] {
  const kept = lines.find((line) => line.id === keptId);
  const key = kept?.section === "company" ? companyKeyOf(kept.text) : null;
  if (!key) {
    return lines;
  }
  return lines.filter(
    (line) =>
      line.id === keptId ||
      line.section !== "company" ||
      line.state !== "kept" ||
      companyKeyOf(line.text) !== key,
  );
}

/** A person writes, replaces or removes one line of the owners' notes. */
export function applyBriefOp(
  brief: RecordBrief,
  op: BriefOp,
  actor: Actor,
  now: Date,
  newId: () => string,
): { readonly brief: RecordBrief; readonly summary: string } {
  const at = now.toISOString();
  if (actor.kind !== "person") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a person writes the brief; record a note instead",
    );
  }
  checkCompanyLine(op.section, op.text);
  checkHeadingLine(op.section, op.text);
  const bump = (lines: RecordBrief["lines"], summary: string) => ({
    brief: { ...brief, lines, version: brief.version + 1 },
    summary,
  });
  // A stored proposed line is never read, so it can't be replaced either.
  const found = op.lineId
    ? brief.lines.find((line) => line.id === op.lineId && line.state === "kept")
    : undefined;
  if (op.lineId && !found) {
    throw new RecordRuleBroken("not-found", "That line is gone");
  }
  if (found) {
    if (op.text === "") {
      return bump(
        brief.lines.filter((line) => line.id !== found.id),
        `Removed: ${found.text}`,
      );
    }
    return bump(
      oneHeading(
        oneLinePerCompanyKey(
          brief.lines.map((line) =>
            line.id === found.id
              ? {
                  ...line,
                  section: op.section,
                  text: op.text,
                  by: actor,
                  at,
                  state: "kept",
                }
              : line,
          ),
          found.id,
        ),
        found.id,
      ),
      `Brief: ${op.text}`,
    );
  }
  if (op.text === "") {
    throw new RecordRuleBroken("invalid", "Write something");
  }
  const kept = brief.lines.filter((line) => line.state === "kept");
  if (kept.length >= RECORD_BRIEF_LIMITS.lines) {
    throw new RecordRuleBroken(
      "invalid",
      "The brief is full; remove a line first",
    );
  }
  const lineId = newId();
  return bump(
    oneHeading(
      oneLinePerCompanyKey(
        [
          ...brief.lines,
          {
            id: lineId,
            section: op.section,
            text: op.text,
            by: actor,
            at,
            state: "kept",
          },
        ],
        lineId,
      ),
      lineId,
    ),
    `Brief: ${op.text}`,
  );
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
  readonly pass: number;
  readonly checks: number;
  readonly activity: number;
}

/** How many days of trend a project keeps. */
const TREND_DAYS = 120;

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
  const line: TrendDay = {
    day,
    stage: STAGE_ORDER.indexOf(state.stage),
    pass: real.filter((check) => check.result === "pass").length,
    checks: real.length,
    activity: state.activity.at(-1) ?? 0,
  };
  return [...before.filter((d) => d.day !== day), line]
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(-TREND_DAYS);
}

/**
 * A day as stored. The release before 12/12 requires its open-work counts
 * and would drop the whole history without them, so they stay, always 0.
 */
export function storedTrendDay(day: TrendDay) {
  return { ...day, open: 0, serious: 0, opened: 0, closed: 0 };
}

/** Who wrote the legacy migration's records. */
export const MIGRATION_JOB = "migration";
export const MIGRATION_AGENT_KEY = "migration";

/**
 * A project as readers see it: the brief's kept lines only. Stored proposed
 * lines and boundaries stay in storage for the release before 12/12.
 */
export function ownersNotes(project: RecordProject): RecordProject {
  return {
    ...project,
    brief: {
      version: project.brief.version,
      lines: project.brief.lines.filter((line) => line.state === "kept"),
      boundaries: {},
    },
  };
}
