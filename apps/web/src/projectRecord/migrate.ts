import { RECORD_LIMITS, type EventInput } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  ledgerBalances,
  planBackfill,
  type BackfillPlan,
  type LegacyCheck,
  type LegacyHandoff,
  type LegacyInput,
  type LegacyWorkEntry,
  type Placement,
  type PlannedProject,
} from "./backfill";
import {
  MIGRATION_AGENT_KEY,
  MIGRATION_JOB,
  accountKeyActor,
  RecordRuleBroken,
  sha256,
  sourceKey,
  storedEventId,
  type ActorGrant,
} from "./core";
import {
  attachSource,
  createProject,
  importProjectMembers,
  personGrant,
  RECORD_COLLECTIONS,
  readMigrationFootprint,
  recordEvents,
  rollbackMigratedProject,
  systemGrant,
  updateProject,
  type MigrationFootprint,
} from "./store";

export { MIGRATION_AGENT_KEY, MIGRATION_JOB };

/**
 * Moves the legacy builder records into the project record through store
 * functions only. Planning is pure; applying is idempotent (every write has a
 * stable id and is skipped once present), so a second run writes nothing and
 * an interrupted run finishes where it stopped. Nothing is ever published.
 */

export const UNSORTED_NAME = "Unsorted activity";

/** A person's answers to what the migration will not decide on its own. */
export const migrationDecisionsSchema = z
  .object({
    /** Legacy (or record) project ids to bring over as archived. */
    archive: z.array(z.string().min(1)).default([]),
  })
  .strict();
export type MigrationDecisions = z.infer<typeof migrationDecisionsSchema>;

/** Who writes an event, so attribution matches where the row came from. */
type Writer =
  | {
      readonly as: "person" | "account-key" | "system" | "migration-agent";
      readonly uid: string;
    }
  | { readonly as: "source"; readonly uid: string; readonly sourceId: string };

export const LEDGER_ROWS = [
  "projects",
  "projects.flagged",
  "projects.archived",
  "projects.unsorted",
  "members",
  "sources",
  "workEntries.mapped",
  "workEntries.unattached",
  "checks.mapped",
  "checks.unattached",
  "handoffs.mapped",
  "handoffs.unattached",
  "handoffs.closed",
  "questions",
] as const;
export type LedgerRow = (typeof LEDGER_ROWS)[number];

interface PlannedEvent {
  readonly row: LedgerRow;
  readonly writer: Writer;
  readonly input: EventInput;
  /** The stored id, known before writing. */
  readonly id: string;
  /** Closes a loop opened in the first pass, so it writes after it. */
  readonly second: boolean;
}

export interface ProjectStep {
  readonly id: string;
  readonly name: string;
  readonly line: string;
  readonly kind: "legacy" | "flagged" | "unsorted";
  readonly archive: boolean;
  readonly firstOwner: string;
  readonly members: Readonly<Record<string, "owner" | "viewer">>;
  readonly sources: readonly {
    kind: "repo" | "site";
    key: string;
    ref: string;
  }[];
  readonly events: readonly PlannedEvent[];
}

export interface MigrationPlan {
  readonly backfill: BackfillPlan;
  readonly balanced: boolean;
  readonly steps: readonly ProjectStep[];
  readonly planned: Readonly<Record<LedgerRow, number>>;
}

function grantFor(writer: Writer, projectId: string): ActorGrant {
  switch (writer.as) {
    case "person":
      return personGrant(writer.uid);
    case "system":
      return systemGrant(MIGRATION_JOB, writer.uid);
    case "account-key":
      return {
        actor: accountKeyActor(writer.uid),
        principalId: writer.uid,
        scopes: ["read", "record", "loops"],
        projectIds: [projectId],
      };
    case "migration-agent":
      return {
        actor: {
          kind: "agent",
          keyId: MIGRATION_AGENT_KEY,
          holderId: writer.uid,
          label: "Migration",
        },
        principalId: writer.uid,
        scopes: ["read", "record"],
        projectIds: [projectId],
      };
    default:
      return {
        actor: { kind: "source", sourceId: writer.sourceId, adapter: "github" },
        principalId: writer.uid,
        scopes: ["read", "record"],
        projectIds: [projectId],
      };
  }
}

const sourceIdOf = (key: string) => sha256(key).slice(0, 32);

function clip(value: string | null | undefined, max: number) {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed.slice(0, max) : undefined;
}

/** A legacy date the record accepts, or none (the record then uses now). */
function eventAt(value: string | null | undefined, now: Date) {
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(time) && time <= now.getTime()
    ? new Date(time).toISOString()
    : undefined;
}

function webUrl(value: string | null | undefined) {
  if (!value || value.length > 2048 || !/^https?:\/\//u.test(value)) {
    return undefined;
  }
  return URL.canParse(value) ? value : undefined;
}

function repoKey(repo: string | null | undefined): string | null {
  if (!repo) {
    return null;
  }
  try {
    return sourceKey("repo", repo);
  } catch {
    return null;
  }
}

function compact(input: EventInput): EventInput {
  return Object.fromEntries(
    Object.entries(input).filter(([, v]) => v !== undefined),
  ) as EventInput;
}

/** The repo source this project holds for a repo name, if any. */
function heldRepo(
  repo: string | null | undefined,
  held: ReadonlySet<string>,
): string | undefined {
  const key = repoKey(repo);
  return key && held.has(key) ? sourceIdOf(key) : undefined;
}

function entryEvent(
  entry: LegacyWorkEntry,
  row: LedgerRow,
  held: ReadonlySet<string>,
  now: Date,
): Omit<PlannedEvent, "id"> {
  const attached = heldRepo(entry.repoName, held);
  const key = repoKey(entry.repoName);
  const fromGitHub =
    entry.source === "github_commit" ||
    entry.source === "github_release" ||
    entry.source === "github_pr";
  const writer: Writer =
    entry.source === "manual"
      ? { as: "person", uid: entry.ownerId }
      : fromGitHub
        ? {
            as: "source",
            uid: entry.ownerId,
            // The repo it came from, even when that repo is on no project here.
            sourceId: attached ?? (key ? sourceIdOf(key) : "github"),
          }
        : { as: "account-key", uid: entry.ownerId };
  const kind = !fromGitHub
    ? "note"
    : entry.source === "github_release"
      ? "release"
      : "commit";
  return {
    row,
    writer,
    second: false,
    input: compact({
      clientId: `legacy-workentry-${entry.id}`,
      kind,
      title: clip(entry.title, RECORD_LIMITS.title) ?? "Untitled update",
      body: clip(entry.body, RECORD_LIMITS.body),
      at: eventAt(entry.occurredAt, now),
      sourceId: attached,
      url: webUrl(entry.url),
    }),
  };
}

function checkResult(tone: string): "pass" | "warn" | "fail" {
  if (tone === "yes") {
    return "pass";
  }
  return tone === "no" ? "fail" : "warn";
}

function checkEvent(
  check: LegacyCheck,
  row: LedgerRow,
  held: ReadonlySet<string>,
  now: Date,
): Omit<PlannedEvent, "id"> {
  const name = clip(check.analysis, 60) ?? "check";
  const byKey = check.postedBy === "key" || check.postedBy === "agent";
  return {
    row,
    writer: { as: byKey ? "account-key" : "system", uid: check.ownerId },
    second: false,
    input: compact({
      clientId: `legacy-check-${check.repo}-${check.analysis}`,
      kind: "check",
      title:
        clip(
          `${name}: ${check.verdict || "no verdict"}`,
          RECORD_LIMITS.title,
        ) ?? name,
      body: clip(check.detail, RECORD_LIMITS.body),
      at: eventAt(check.runAt, now),
      sourceId: heldRepo(check.repo, held),
      data: {
        name,
        result: checkResult(check.tone),
        simulated: check.simulated ?? false,
      },
    }),
  };
}

function handoffEvents(
  handoff: LegacyHandoff,
  row: LedgerRow,
  projectId: string,
  now: Date,
): Omit<PlannedEvent, "id">[] {
  const writer: Writer = { as: "person", uid: handoff.ownerId };
  const clientId = `legacy-handoff-${handoff.id}`;
  const title =
    clip(handoff.title, RECORD_LIMITS.title) ??
    `${handoff.kind || "task"} on ${handoff.repo}`;
  const failed =
    handoff.status === "failed" ? "\n\nThe last attempt failed." : "";
  const task: Omit<PlannedEvent, "id"> = {
    row,
    writer,
    second: false,
    input: compact({
      clientId,
      kind: "task",
      title,
      body: clip(`${handoff.brief ?? ""}${failed}`, RECORD_LIMITS.body),
      at: eventAt(handoff.createdAt, now),
    }),
  };
  if (handoff.status !== "done") {
    return [task];
  }
  return [
    task,
    {
      row: "handoffs.closed",
      writer,
      second: true,
      input: compact({
        clientId: `${clientId}-done`,
        kind: "note",
        title: clip(`Done: ${title}`, RECORD_LIMITS.title)!,
        body: clip(handoff.resultSummary, RECORD_LIMITS.body),
        at: eventAt(handoff.finishedAt, now),
        resolves: storedEventId(
          projectId,
          grantFor(writer, projectId).actor,
          clientId,
        ),
      }),
    },
  ];
}

function question(
  uid: string,
  clientId: string,
  title: string,
  body: string,
): Omit<PlannedEvent, "id"> {
  return {
    row: "questions",
    writer: { as: "migration-agent", uid },
    second: false,
    input: { clientId, kind: "question", title, body },
  };
}

function flagWords(flag: string): string {
  if (flag === "placeholder-name") {
    return "its name looks like a placeholder";
  }
  return flag === "looks-like-a-role"
    ? "its name reads like a job title"
    : flag;
}

/** Give every event its stored id, renaming a clientId only if two rows share one. */
function withIds(
  projectId: string,
  events: readonly Omit<PlannedEvent, "id">[],
): PlannedEvent[] {
  const taken = new Set<string>();
  return events.map((event) => {
    const actor = grantFor(event.writer, projectId).actor;
    let clientId = event.input.clientId;
    for (let n = 2; taken.has(storedEventId(projectId, actor, clientId)); n++) {
      clientId = `${event.input.clientId}-${n}`;
    }
    const id = storedEventId(projectId, actor, clientId);
    taken.add(id);
    return { ...event, id, input: { ...event.input, clientId } };
  });
}

export function unsortedProjectId(uid: string): string {
  return `unsorted-${sha256(`unsorted\n${uid}`).slice(0, 24)}`;
}

const sourceRef = (key: string) => `https://${key.slice(key.indexOf(":") + 1)}`;

interface Routed {
  entries: { row: LedgerRow; entry: LegacyWorkEntry }[];
  checks: { row: LedgerRow; check: LegacyCheck }[];
  handoffs: { row: LedgerRow; handoff: LegacyHandoff }[];
  questions: Omit<PlannedEvent, "id">[];
}

function routeRows(input: LegacyInput, backfill: BackfillPlan) {
  const byTarget = new Map<string, Routed>();
  /** Unsorted activity project id → its one owner. */
  const unsorted = new Map<string, string>();
  const unsortedFor = (uid: string) => {
    const id = unsortedProjectId(uid);
    unsorted.set(id, uid);
    return id;
  };
  const bucket = (target: string) => {
    let routed = byTarget.get(target);
    if (!routed) {
      routed = { entries: [], checks: [], handoffs: [], questions: [] };
      byTarget.set(target, routed);
    }
    return routed;
  };
  const targetOf = (placement: Placement, ownerId: string) =>
    placement.to === "project"
      ? { id: placement.projectId, mapped: true }
      : placement.to === "unsorted"
        ? { id: unsortedFor(ownerId), mapped: false }
        : null;
  input.workEntries.forEach((entry, i) => {
    const target = targetOf(backfill.placements.workEntries[i]!, entry.ownerId);
    bucket(target!.id).entries.push({
      entry,
      row: target!.mapped ? "workEntries.mapped" : "workEntries.unattached",
    });
  });
  input.checks.forEach((check, i) => {
    const target = targetOf(backfill.placements.checks[i]!, check.ownerId);
    bucket(target!.id).checks.push({
      check,
      row: target!.mapped ? "checks.mapped" : "checks.unattached",
    });
  });
  input.handoffs.forEach((handoff, i) => {
    const target = targetOf(backfill.placements.handoffs[i]!, handoff.ownerId);
    if (target) {
      bucket(target.id).handoffs.push({
        handoff,
        row: target.mapped ? "handoffs.mapped" : "handoffs.unattached",
      });
    }
  });
  return { byTarget, bucket, unsorted, unsortedFor };
}

function legacyStep(
  project: PlannedProject,
  legacy: LegacyInput["projects"][number] | undefined,
  decisions: MigrationDecisions,
  losers: ReadonlyMap<string, readonly string[]>,
): Omit<ProjectStep, "events"> & { questions: Omit<PlannedEvent, "id">[] } {
  const archive =
    decisions.archive.includes(project.legacyId) ||
    decisions.archive.includes(project.id);
  const firstOwner = project.owners[0]!;
  const lost = new Set(losers.get(project.id) ?? []);
  const questions: Omit<PlannedEvent, "id">[] = [];
  if (project.flags.length && !archive) {
    questions.push(
      question(
        firstOwner,
        `legacy-question-project-${project.id}`,
        "Archive or rename this project?",
        `Brought over as "${project.name}", but ${project.flags.map((f) => flagWords(f)).join(" and ")}. Rename it, or archive it if it was never a project.`,
      ),
    );
  }
  for (const key of lost) {
    questions.push(
      question(
        firstOwner,
        `legacy-question-source-${key}`,
        `Does ${key.slice(key.indexOf(":") + 1)} belong to this project?`,
        "Before the move, this and another project both named it, and a source belongs to one project. It stayed with the other one; detach it there and attach it here if it belongs here.",
      ),
    );
  }
  return {
    id: project.id,
    name: project.name || "(untitled)",
    line: clip(legacy?.description, RECORD_LIMITS.lineLength) ?? "",
    kind: project.flags.length ? "flagged" : "legacy",
    archive,
    firstOwner,
    members: Object.fromEntries([
      ...project.viewers.map((uid) => [uid, "viewer"] as const),
      ...project.owners.map((uid) => [uid, "owner"] as const),
    ]),
    sources: project.sources
      .filter((source) => !lost.has(source.key))
      .map((source) => ({ ...source, ref: sourceRef(source.key) })),
    questions,
  };
}

/** Pure: everything the migration will write, with each write's stored id. */
export function planMigration(
  input: LegacyInput,
  decisions: MigrationDecisions,
  now: Date,
): MigrationPlan {
  const backfill = planBackfill(input);
  // A source on several projects stays with the first; the rest get a question.
  const losers = new Map<string, string[]>();
  for (const conflict of backfill.sourceConflicts) {
    for (const id of conflict.projects.slice(1)) {
      losers.set(id, [...(losers.get(id) ?? []), conflict.key]);
    }
  }
  const legacyById = new Map(
    input.projects.map((p) => [`${p.storageOwnerId}/${p.id}`, p]),
  );
  const { byTarget, bucket, unsorted, unsortedFor } = routeRows(
    input,
    backfill,
  );
  const heads = backfill.projects.map((project) =>
    legacyStep(
      project,
      legacyById.get(`${project.owners[0]}/${project.legacyId}`),
      decisions,
      losers,
    ),
  );
  const attachedRepos = new Set(
    heads.flatMap((h) => h.sources.map((s) => s.key)),
  );
  for (const grid of input.grids) {
    for (const repo of grid.repos) {
      const key = repoKey(repo.fullName);
      const tied =
        grid.ties[repo.fullName] ?? grid.ties[repo.fullName.toLowerCase()];
      if (!tied && key && !attachedRepos.has(key)) {
        bucket(unsortedFor(grid.ownerId)).questions.push(
          question(
            grid.ownerId,
            `legacy-question-gridrepo-${repo.fullName.toLowerCase()}`,
            `Which project is ${repo.fullName}?`,
            "You imported this repo but never tied it to a project. Attach it to one, or leave it.",
          ),
        );
      }
    }
  }
  const unsortedHeads = [...unsorted].map(([id, uid]) => {
    return {
      id,
      name: UNSORTED_NAME,
      line: "",
      kind: "unsorted" as const,
      archive: false,
      firstOwner: uid,
      members: { [uid]: "owner" as const },
      sources: [],
      questions: [],
    };
  });
  const steps: ProjectStep[] = [...heads, ...unsortedHeads].map(
    ({ questions, ...head }) => {
      const routed = byTarget.get(head.id);
      const held = new Set(head.sources.map((s) => s.key));
      const events = [
        ...(routed?.entries ?? []).map(({ entry, row }) =>
          entryEvent(entry, row, held, now),
        ),
        ...(routed?.checks ?? []).map(({ check, row }) =>
          checkEvent(check, row, held, now),
        ),
        ...(routed?.handoffs ?? []).flatMap(({ handoff, row }) =>
          handoffEvents(handoff, row, head.id, now),
        ),
        ...questions,
        ...(routed?.questions ?? []),
      ];
      return { ...head, events: withIds(head.id, events) };
    },
  );
  return {
    backfill,
    balanced: ledgerBalances(backfill, input),
    steps,
    planned: tally(steps, () => true),
  };
}

function emptyLedger(): Record<LedgerRow, number> {
  return Object.fromEntries(LEDGER_ROWS.map((row) => [row, 0])) as Record<
    LedgerRow,
    number
  >;
}

/** Count each planned write, or only those `present` says exist. */
function tally(
  steps: readonly ProjectStep[],
  present: (step: ProjectStep, what: PresenceQuery) => boolean,
): Record<LedgerRow, number> {
  const ledger = emptyLedger();
  for (const step of steps) {
    const kindRow: LedgerRow =
      step.kind === "unsorted"
        ? "projects.unsorted"
        : step.kind === "flagged"
          ? "projects.flagged"
          : "projects";
    ledger[kindRow] += present(step, { project: true }) ? 1 : 0;
    if (step.archive) {
      ledger["projects.archived"] += present(step, { archived: true }) ? 1 : 0;
    }
    for (const [uid, role] of Object.entries(step.members)) {
      ledger.members += present(step, { member: [uid, role] }) ? 1 : 0;
    }
    for (const source of step.sources) {
      ledger.sources += present(step, { sourceKey: source.key }) ? 1 : 0;
    }
    for (const event of step.events) {
      const done =
        event.row === "handoffs.closed"
          ? present(step, { closedLoop: event.input.resolves! }) &&
            present(step, { eventId: event.id })
          : present(step, { eventId: event.id });
      ledger[event.row] += done ? 1 : 0;
    }
  }
  return ledger;
}

type PresenceQuery =
  | { project: true }
  | { archived: true }
  | { member: [string, "owner" | "viewer"] }
  | { sourceKey: string }
  | { eventId: string }
  | { closedLoop: string };

function isPresent(fp: MigrationFootprint, what: PresenceQuery): boolean {
  if ("project" in what) {
    return fp.project !== null;
  }
  if ("archived" in what) {
    return fp.project?.status === "archived";
  }
  if ("member" in what) {
    return fp.project?.members[what.member[0]] === what.member[1];
  }
  if ("sourceKey" in what) {
    return fp.sourceKeys.has(what.sourceKey);
  }
  if ("eventId" in what) {
    return fp.eventIds.has(what.eventId);
  }
  return fp.closedLoopIds.has(what.closedLoop);
}

export interface MigrationLedger {
  readonly rows: Readonly<
    Record<LedgerRow, { planned: number; written: number }>
  >;
  readonly balanced: boolean;
}

/** Reads the record back and compares it with the plan, row by row. */
export async function verifyMigration(
  db: Firestore,
  plan: MigrationPlan,
): Promise<MigrationLedger> {
  const footprints = await readMigrationFootprint(
    db,
    plan.steps.map((s) => s.id),
  );
  const written = tally(plan.steps, (step, what) =>
    isPresent(footprints.get(step.id)!, what),
  );
  const rows = Object.fromEntries(
    LEDGER_ROWS.map((row) => [
      row,
      { planned: plan.planned[row], written: written[row] },
    ]),
  ) as Record<LedgerRow, { planned: number; written: number }>;
  return {
    rows,
    balanced: LEDGER_ROWS.every(
      (row) => rows[row].planned === rows[row].written,
    ),
  };
}

class OutOfBudget extends Error {}

export interface ApplyResult {
  /** Store calls that wrote something. Zero on a run after a complete one. */
  readonly writes: number;
  readonly interrupted: boolean;
  readonly problems: readonly string[];
}

/**
 * Writes the plan. `budget` caps store writes so a test can stop it midway,
 * as a crash would; running again finishes the job.
 */
export async function applyMigration(
  db: Firestore,
  plan: MigrationPlan,
  now: Date,
  options: { budget?: number } = {},
): Promise<ApplyResult> {
  let writes = 0;
  const problems: string[] = [];
  const spend = () => {
    if (options.budget !== undefined && writes >= options.budget) {
      throw new OutOfBudget();
    }
    writes += 1;
  };
  try {
    for (const step of plan.steps) {
      await applyStep(db, step, now, spend, problems);
    }
  } catch (error) {
    if (error instanceof OutOfBudget) {
      return { writes, interrupted: true, problems };
    }
    throw error;
  }
  return { writes, interrupted: false, problems };
}

async function applyStep(
  db: Firestore,
  step: ProjectStep,
  now: Date,
  spend: () => void,
  problems: string[],
): Promise<void> {
  const fp = (await readMigrationFootprint(db, [step.id])).get(step.id)!;
  let project = fp.project;
  if (!project) {
    spend();
    project = await createProject(
      db,
      systemGrant(MIGRATION_JOB, step.firstOwner),
      { id: step.id, name: step.name, line: step.line, status: "active" },
      now,
    );
  }
  if (
    project.createdBy.kind !== "system" ||
    project.createdBy.job !== MIGRATION_JOB
  ) {
    problems.push(`${step.id}: exists and was not made by the migration`);
    return;
  }
  // Once a person has changed who is on the project or its status, a rerun
  // leaves both alone: it never brings back someone an owner removed or
  // archives a project an owner brought back.
  const ownedByPeople = await changedByPeople(db, step.id);
  if (
    !ownedByPeople &&
    Object.keys(step.members).some((uid) => !project!.members[uid])
  ) {
    spend();
    project = await importProjectMembers(
      db,
      MIGRATION_JOB,
      step.id,
      step.members,
      now,
    );
  }
  if (project.status === "archived") {
    // Archiving is the last write, so everything else is already here.
    return;
  }
  // A source another project already holds can't take this project's events:
  // they stay out and are reported, so the rest of the run still lands.
  const taken = new Set<string>();
  for (const source of step.sources) {
    if (fp.sourceKeys.has(source.key)) {
      continue;
    }
    spend();
    try {
      await attachSource(
        db,
        systemGrant(MIGRATION_JOB, step.firstOwner),
        step.id,
        { kind: source.kind, ref: source.ref, countsPublicly: false },
        now,
      );
    } catch (error) {
      if (!(error instanceof RecordRuleBroken) || error.code !== "taken") {
        throw error;
      }
      taken.add(sourceIdOf(source.key));
      problems.push(`${step.id}: ${source.key} is already on another project`);
    }
  }
  const onTaken = (e: PlannedEvent) =>
    (e.input.sourceId != null && taken.has(e.input.sourceId)) ||
    (e.writer.as === "source" && taken.has(e.writer.sourceId));
  const skipped = step.events.filter(
    (e) => !fp.eventIds.has(e.id) && onTaken(e),
  ).length;
  if (skipped > 0) {
    problems.push(
      `${step.id}: ${skipped} events left out with the source another project holds`,
    );
  }
  for (const second of [false, true]) {
    const pending = step.events.filter(
      (e) => e.second === second && !fp.eventIds.has(e.id) && !onTaken(e),
    );
    await recordInGroups(db, step.id, pending, now, spend);
  }
  if (step.archive && !ownedByPeople) {
    spend();
    await updateProject(
      db,
      systemGrant(MIGRATION_JOB, step.firstOwner),
      step.id,
      { expectedRevision: project.revision, status: "archived" },
      now,
    );
  }
}

const migrationActorSchema = z.object({
  kind: z.literal("system"),
  job: z.literal(MIGRATION_JOB),
});

/** Whether anyone but this migration has written a project-level change. */
async function changedByPeople(db: Firestore, projectId: string) {
  const changes = await db
    .collection(RECORD_COLLECTIONS.projects)
    .doc(projectId)
    .collection(RECORD_COLLECTIONS.events)
    .where("kind", "==", "project")
    .get();
  return changes.docs.some(
    (doc) => !migrationActorSchema.safeParse(doc.get("actor")).success,
  );
}

async function recordInGroups(
  db: Firestore,
  projectId: string,
  events: readonly PlannedEvent[],
  now: Date,
  spend: () => void,
): Promise<void> {
  const byWriter = new Map<string, PlannedEvent[]>();
  for (const event of events) {
    const key = JSON.stringify(event.writer);
    byWriter.set(key, [...(byWriter.get(key) ?? []), event]);
  }
  for (const group of byWriter.values()) {
    const grant = grantFor(group[0]!.writer, projectId);
    for (let i = 0; i < group.length; i += RECORD_LIMITS.eventsPerWrite) {
      spend();
      await recordEvents(
        db,
        grant,
        projectId,
        group.slice(i, i + RECORD_LIMITS.eventsPerWrite).map((e) => e.input),
        now,
        { history: true },
      );
    }
  }
}

export interface RollbackResult {
  readonly deleted: number;
  readonly documents: number;
  readonly absent: number;
  readonly kept: readonly { id: string; reason: string }[];
}

/** Removes only what the migration wrote; legacy collections are never touched. */
export async function rollbackMigration(
  db: Firestore,
  plan: MigrationPlan,
): Promise<RollbackResult> {
  let deleted = 0;
  let documents = 0;
  let absent = 0;
  const kept: { id: string; reason: string }[] = [];
  for (const step of plan.steps) {
    const outcome = await rollbackMigratedProject(
      db,
      MIGRATION_JOB,
      step.id,
      new Set(step.events.map((e) => e.id)),
    );
    if (outcome.outcome === "deleted") {
      deleted += 1;
      documents += outcome.documents;
    } else if (outcome.outcome === "absent") {
      absent += 1;
    } else {
      kept.push({ id: step.id, reason: outcome.reason });
    }
  }
  return { deleted, documents, absent, kept };
}
