import {
  DEFAULT_AGENT_POLICY,
  RECORD_LIMITS,
  recordEventSchema,
  recordLoopSchema,
  recordProjectSchema,
  recordSourceSchema,
  type Actor,
  type EventInput,
  type ProjectStatus,
  type RecordEvent,
} from "@buffalo/schema";
import { z } from "zod";

import {
  agentLevelOn,
  levelAtLeast,
  sha256,
  sourceKey,
  storedEventId,
} from "./core";

/**
 * The Automation Grid connector, as a pure function: a Grid snapshot plus
 * what the record already holds in, an idempotent list of record API calls
 * out. Nothing here reads storage, the network or the clock. Running the
 * plan twice writes nothing the second time, because every write is either
 * keyed by a clientId the record has already seen or guarded by state the
 * first run changed.
 */

/* The Grid is untrusted input: every field is parsed, bounded and optional where it has been seen missing. */

const text = (max: number) =>
  z
    .string()
    .max(max * 4)
    .nullish()
    .transform((value) => (value ?? "").trim());

export const gridProjectSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/u),
  display: z.string().trim().min(1).max(400),
  stage: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z][a-z0-9-]*$/u),
  stage_note: text(2000),
  next_step: text(2000),
  url: text(2048),
});
export type GridProject = z.infer<typeof gridProjectSchema>;

export const gridCellSchema = z.object({
  slug: z.string().trim().min(1).max(100),
  analysis: z.string().trim().min(1).max(60),
  status: z.string().trim().max(40),
  result: text(4000),
  note: text(8000),
  updated_at: z.string().datetime(),
});
export type GridCell = z.infer<typeof gridCellSchema>;

export const gridDataSchema = z.object({
  projects: z.array(gridProjectSchema).max(500),
  cellMap: z.record(z.string().max(200), gridCellSchema),
  openFindings: z.number().int().nonnegative(),
  generated: z.string().max(64).optional(),
});
export type GridData = z.infer<typeof gridDataSchema>;

export const gridFindingSchema = z.object({
  fid: z.number().int().positive(),
  severity: z.enum(["info", "low", "medium", "high", "critical"]),
  status: z.enum(["open", "claimed", "done", "wontfix"]),
  slug: z.string().min(1).max(100).nullable(),
  title: z.string().trim().min(1).max(4000),
  detail: z.string().max(200_000),
});
export type GridFinding = z.infer<typeof gridFindingSchema>;

const ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);

/** Decodes the entities an HTML template escapes; unknown ones stay as written. */
export function decodeEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,8});/giu,
    (whole, name: string) => {
      if (name.startsWith("#")) {
        const code =
          name[1] === "x" || name[1] === "X"
            ? Number.parseInt(name.slice(2), 16)
            : Number.parseInt(name.slice(1), 10);
        return code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole;
      }
      return ENTITIES.get(name.toLowerCase()) ?? whole;
    },
  );
}

function field(block: string, pattern: RegExp): string | null {
  const match = pattern.exec(block);
  return match?.[1] === undefined ? null : decodeEntities(match[1]);
}

/**
 * Reads the Grid's /findings page. Each finding is one `<div class="fnd">`;
 * a block that does not parse is counted, never guessed at.
 */
export function parseGridFindings(html: string): {
  findings: GridFinding[];
  rejected: number;
} {
  const findings: GridFinding[] = [];
  let rejected = 0;
  for (const block of html.split('<div class="fnd">').slice(1)) {
    const parsed = gridFindingSchema.safeParse({
      fid: Number(field(block, /<span class="fid">#(\d+)<\/span>/u)),
      severity: field(block, /<span class="sev sev-([a-z]+)">/u),
      status: field(block, /<span class="fst fst-([a-z]+)">/u),
      slug: field(block, /<a href="\/p\/([^"/?#]+)">/u),
      title: field(block, /<span class="ttl">([\s\S]*?)<\/span>/u),
      detail: field(block, /<div class="det">([\s\S]*?)<\/div>/u) ?? "",
    });
    if (parsed.success) {
      findings.push(parsed.data);
    } else {
      rejected += 1;
    }
  }
  return { findings, rejected };
}

/* What the record already holds for one Grid project, read through the public API. */

export const gridRecordStateSchema = z.object({
  project: recordProjectSchema.pick({
    id: true,
    name: true,
    status: true,
    revision: true,
    agents: true,
  }),
  sources: z.array(recordSourceSchema.pick({ kind: true, key: true })),
  openLoops: z.array(recordLoopSchema),
  events: z.array(recordEventSchema),
});
export type GridRecordState = z.infer<typeof gridRecordStateSchema>;

export interface GridSyncInput {
  readonly data: GridData;
  readonly findings: readonly GridFinding[];
  /** Finding blocks the parser could not read. Any at all stops loops closing on absence. */
  readonly rejectedFindings: number;
  /** By lowercased Grid slug; missing means the record has no project for it yet. */
  readonly record: ReadonlyMap<string, GridRecordState>;
  /** By normalized site key (`site:<host>`): the visible project that already holds it. */
  readonly siteHolders: ReadonlyMap<string, string>;
  /**
   * Who the sync acts as, from GET /api/agent-keys/self: its events and loops
   * are the ones it manages, and its stored event ids follow from it.
   */
  readonly self: Extract<Actor, { kind: "agent" }>;
  readonly now: Date;
}

export const GRID_TOOL_PREFIX = "automation-grid/";

export const GRID_ANALYSES = Object.freeze({
  board: { label: "Board", simulated: true },
  consumer: { label: "Consumer panel", simulated: true },
  pricing: { label: "Pricing", simulated: true },
  cfo: { label: "CFO", simulated: true },
  critic: { label: "Critic", simulated: true },
  competitors: { label: "Competitors", simulated: false },
  distribution: { label: "Distribution", simulated: false },
  seo: { label: "SEO audit", simulated: false },
  smoke: { label: "Smoke test", simulated: false },
} satisfies Record<string, { label: string; simulated: boolean }>);
type GridAnalysis = keyof typeof GRID_ANALYSES;

function isGridAnalysis(value: string): value is GridAnalysis {
  return Object.hasOwn(GRID_ANALYSES, value);
}

export type GridNotice =
  | { kind: "finding-unknown-slug"; slug: string | null; fid: number }
  | { kind: "finding-reopened"; slug: string; fid: number }
  | { kind: "site-taken"; slug: string; url: string }
  | { kind: "site-invalid"; slug: string; url: string }
  | { kind: "archived-skipped"; slug: string; events: number }
  | { kind: "check-future"; slug: string; analysis: string }
  | { kind: "status-needs-act"; slug: string; status: ProjectStatus }
  | {
      kind: "findings-unreliable";
      parsedOpen: number;
      gridOpen: number;
      rejected: number;
    };

export interface GridLoopClose {
  readonly loopId: string;
  readonly outcome: "done" | "dropped";
  readonly why: "next-step-changed" | "finding-closed" | "finding-gone";
}

export interface GridProjectPlan {
  readonly slug: string;
  /** null: create it first, then attach the tool source that identifies it. */
  readonly projectId: string | null;
  readonly revision: number | null;
  readonly create: {
    readonly name: string;
    readonly line: string;
    readonly status: ProjectStatus;
  } | null;
  /** Status to set before anything else (never archived: events come first). */
  readonly statusBefore: ProjectStatus | null;
  readonly attach: readonly {
    readonly kind: "tool" | "site";
    readonly ref: string;
    readonly label: string;
  }[];
  readonly closeLoops: readonly GridLoopClose[];
  readonly events: readonly EventInput[];
  /** Archive after the events, since an archived project takes none. */
  readonly archiveAfter: boolean;
}

export interface GridSyncPlan {
  readonly projects: readonly GridProjectPlan[];
  readonly notices: readonly GridNotice[];
}

export function gridStatus(stage: string): ProjectStatus {
  if (stage === "paused") {
    return "paused";
  }
  return stage === "historical" ? "archived" : "active";
}

/** Cuts at a word boundary and marks the cut, so a clipped line never reads as whole. */
export function clip(value: string, max: number): string {
  const flat = value.trim();
  if (flat.length <= max) {
    return flat;
  }
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space >= max * 0.5 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function oneLine(value: string, max: number): string {
  return clip(value.replace(/\s+/gu, " "), max);
}

/** Absent rather than empty: an event body is optional. */
function bodyOf(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed ? clip(trimmed, RECORD_LIMITS.body) : undefined;
}

const STAGE_TITLE = /^Stage: ([a-z][a-z0-9-]*) \(Automation Grid\)$/u;

/**
 * Pass, warn or fail from a cell's own words. Only an unambiguous verdict
 * passes or fails; anything else is a warn.
 */
export function gridVerdict(cell: GridCell): "pass" | "warn" | "fail" {
  if (cell.status === "fail") {
    return "fail";
  }
  const result = cell.result.trim();
  switch (cell.analysis) {
    case "smoke":
      return /^(?:✓|✔|pass(?:ed)?|ok|green)$/iu.test(result) ? "pass" : "warn";
    case "seo": {
      if (!/^\d{1,3}$/u.test(result)) {
        return "warn";
      }
      const score = Number(result);
      if (score >= 90) {
        return "pass";
      }
      return score < 50 ? "fail" : "warn";
    }
    case "board":
      // An investor's "PASS" is a no. Only unconditional funding is a yes.
      if (/^pass\b/iu.test(result)) {
        return "fail";
      }
      return /^fund\b/iu.test(result) &&
        !/\b(?:if|conditions?|w\/|pass)\b/iu.test(result)
        ? "pass"
        : "warn";
    default:
      return "warn";
  }
}

/** An agent is its holder and name, so a rotated key still owns its past work. */
function mine(actor: Actor, self: Extract<Actor, { kind: "agent" }>): boolean {
  return (
    actor.kind === "agent" &&
    actor.holderId === self.holderId &&
    actor.label.trim().toLowerCase() === self.label.trim().toLowerCase()
  );
}

function byTime(left: RecordEvent, right: RecordEvent): number {
  return (
    left.recordedAt.localeCompare(right.recordedAt) ||
    left.at.localeCompare(right.at) ||
    left.id.localeCompare(right.id)
  );
}

export function siteKeyOf(url: string): string | null {
  if (!/^https?:\/\/[^\s/]+\.[^\s/]+/iu.test(url)) {
    return null;
  }
  try {
    return sourceKey("site", url);
  } catch {
    return null;
  }
}

interface ProjectContext {
  readonly grid: GridProject;
  readonly state: GridRecordState | null;
  readonly findings: readonly GridFinding[];
  readonly cells: readonly GridCell[];
  readonly input: GridSyncInput;
  readonly claimedSites: Set<string>;
  readonly closeOnAbsence: boolean;
  readonly notices: GridNotice[];
}

function planProject(context: ProjectContext): GridProjectPlan {
  const { grid, state, input, notices } = context;
  const agent: Actor = input.self;
  const eventId = (clientId: string) =>
    state ? storedEventId(state.project.id, agent, clientId) : null;
  const known = new Set(state?.events.map((event) => event.id) ?? []);
  const myEvents = (state?.events ?? [])
    .filter((event) => mine(event.actor, input.self))
    .sort(byTime);
  const openLoops = new Map(
    (state?.openLoops ?? []).map((loop) => [loop.id, loop]),
  );
  const myOpenLoops = (state?.openLoops ?? []).filter((loop) =>
    mine(loop.openedBy, input.self),
  );

  const events: EventInput[] = [];
  const closeLoops: GridLoopClose[] = [];
  const attach: { kind: "tool" | "site"; ref: string; label: string }[] = [];
  const target = gridStatus(grid.stage);

  // Stage: one note per change, numbered so a stage the Grid returns to records again.
  const stageNotes = myEvents.filter(
    (event) => event.kind === "note" && STAGE_TITLE.test(event.title),
  );
  const recordedStage = STAGE_TITLE.exec(stageNotes.at(-1)?.title ?? "")?.[1];
  const stageChanged = recordedStage !== grid.stage;
  const stageMoved = recordedStage !== undefined && stageChanged;
  if (stageChanged) {
    events.push({
      clientId: `grid-stage-${grid.slug}-${stageNotes.length}-${grid.stage}`,
      kind: "note",
      title: `Stage: ${grid.stage} (Automation Grid)`,
      body: bodyOf(grid.stage_note),
    });
  }

  // Next step: one open task. A new step closes the one before it.
  const nextTitle = grid.next_step
    ? oneLine(grid.next_step, RECORD_LIMITS.title)
    : null;
  const myTasks = myEvents.filter((event) => event.kind === "task");
  for (const loop of myOpenLoops.filter((l) => l.kind === "task")) {
    if (loop.title !== nextTitle) {
      closeLoops.push({
        loopId: loop.id,
        outcome: stageMoved ? "done" : "dropped",
        why: "next-step-changed",
      });
    }
  }
  if (nextTitle && myTasks.at(-1)?.title !== nextTitle) {
    events.push({
      clientId: `grid-next-${grid.slug}-${myTasks.length}-${sha256(nextTitle).slice(0, 10)}`,
      kind: "task",
      title: nextTitle,
      // The whole step stays readable when the title had to be cut.
      body:
        nextTitle === grid.next_step.trim()
          ? undefined
          : bodyOf(grid.next_step),
    });
  }

  // Findings: each open one once; one that closed upstream closes here.
  const managedFindingLoops = new Set<string>();
  for (const finding of context.findings) {
    const clientId = `grid-finding-${finding.fid}`;
    const id = eventId(clientId);
    if (id) {
      managedFindingLoops.add(id);
    }
    const loop = id ? openLoops.get(id) : undefined;
    if (finding.status === "open" || finding.status === "claimed") {
      if (id && known.has(id)) {
        if (!loop) {
          notices.push({
            kind: "finding-reopened",
            slug: grid.slug,
            fid: finding.fid,
          });
        }
        continue;
      }
      events.push({
        clientId,
        kind: "finding",
        title: oneLine(finding.title, RECORD_LIMITS.title),
        body: bodyOf(finding.detail),
        data: { severity: finding.severity },
      });
    } else if (loop) {
      closeLoops.push({
        loopId: loop.id,
        outcome: finding.status === "wontfix" ? "dropped" : "done",
        why: "finding-closed",
      });
    }
  }
  if (context.closeOnAbsence) {
    for (const loop of myOpenLoops) {
      if (loop.kind === "finding" && !managedFindingLoops.has(loop.id)) {
        closeLoops.push({
          loopId: loop.id,
          outcome: "done",
          why: "finding-gone",
        });
      }
    }
  }

  // Founder analyses: one check per cell version; the record keeps the newest per name.
  for (const cell of context.cells) {
    if (!isGridAnalysis(cell.analysis)) {
      continue;
    }
    if (cell.status !== "done" && cell.status !== "fail") {
      continue;
    }
    if (Date.parse(cell.updated_at) > input.now.getTime()) {
      notices.push({
        kind: "check-future",
        slug: grid.slug,
        analysis: cell.analysis,
      });
      continue;
    }
    const clientId = `grid-check-${grid.slug}-${cell.analysis}-${cell.updated_at}`;
    const id = eventId(clientId);
    if (id && known.has(id)) {
      continue;
    }
    const analysis = GRID_ANALYSES[cell.analysis];
    events.push({
      clientId,
      kind: "check",
      title: oneLine(
        `${analysis.label}: ${cell.result || cell.status}`,
        RECORD_LIMITS.title,
      ),
      body: bodyOf(cell.note),
      at: new Date(cell.updated_at).toISOString(),
      data: {
        name: cell.analysis,
        result: gridVerdict(cell),
        simulated: analysis.simulated,
      },
    });
  }

  // Sources: the tool source is the project's identity; the site is attached once.
  if (!state) {
    attach.push({
      kind: "tool",
      ref: `${GRID_TOOL_PREFIX}${grid.slug}`,
      label: clip(`Automation Grid: ${grid.display}`, 120),
    });
  }
  if (grid.url) {
    const key = siteKeyOf(grid.url);
    const holder = key ? input.siteHolders.get(key) : undefined;
    if (!key) {
      notices.push({ kind: "site-invalid", slug: grid.slug, url: grid.url });
    } else if (state?.sources.some((source) => source.key === key)) {
      context.claimedSites.add(key);
    } else if (
      context.claimedSites.has(key) ||
      (holder !== undefined && holder !== state?.project.id)
    ) {
      notices.push({ kind: "site-taken", slug: grid.slug, url: grid.url });
    } else {
      context.claimedSites.add(key);
      attach.push({ kind: "site", ref: grid.url, label: clip(grid.url, 120) });
    }
  }

  // Status follows the Grid only when its stage changes, so an owner's own
  // choice in between stands.
  const current = state?.project.status ?? null;
  const wanted = stageChanged ? target : current;
  // Changing a project's status is Act. Below it the Grid asks a person
  // instead, once per stage change, and leaves the status as it is.
  const level = agentLevelOn(
    state?.project ?? { agents: DEFAULT_AGENT_POLICY },
    input.self,
  );
  const mayAct = level === null || levelAtLeast(level, "act");
  // A new project is created paused when the Grid says so; only archiving waits.
  const startsAs = state ? current : target === "archived" ? "active" : target;
  const askFor = wanted && wanted !== startsAs ? wanted : null;
  if (!mayAct && askFor && stageChanged) {
    notices.push({ kind: "status-needs-act", slug: grid.slug, status: askFor });
    events.push({
      clientId: `grid-status-${grid.slug}-${stageNotes.length}-${askFor}`,
      kind: "question",
      title: oneLine(
        `Mark ${grid.display} ${askFor}? The Grid's stage is now ${grid.stage}.`,
        RECORD_LIMITS.title,
      ),
    });
  }
  const want = mayAct ? wanted : current;
  const statusBefore =
    state && want && want !== "archived" && want !== current ? want : null;
  const archiveAfter = want === "archived" && current !== "archived";
  const blocked = current === "archived" && want === "archived";
  if (blocked && events.length) {
    notices.push({
      kind: "archived-skipped",
      slug: grid.slug,
      events: events.length,
    });
  }

  return {
    slug: grid.slug,
    projectId: state?.project.id ?? null,
    revision: state?.project.revision ?? null,
    create: state
      ? null
      : {
          name: clip(grid.display, RECORD_LIMITS.nameLength),
          line: oneLine(grid.stage_note, RECORD_LIMITS.lineLength),
          status: target === "archived" ? "active" : target,
        },
    statusBefore,
    attach,
    closeLoops,
    events: blocked ? [] : events,
    archiveAfter,
  };
}

export function planGridSync(input: GridSyncInput): GridSyncPlan {
  const notices: GridNotice[] = [];
  const slugs = new Set(input.data.projects.map((project) => project.slug));
  const findingsBySlug = new Map<string, GridFinding[]>();
  for (const finding of input.findings) {
    if (finding.slug && slugs.has(finding.slug)) {
      findingsBySlug.set(finding.slug, [
        ...(findingsBySlug.get(finding.slug) ?? []),
        finding,
      ]);
    } else if (finding.status === "open" || finding.status === "claimed") {
      notices.push({
        kind: "finding-unknown-slug",
        slug: finding.slug,
        fid: finding.fid,
      });
    }
  }
  const parsedOpen = input.findings.filter(
    (f) => f.status === "open" || f.status === "claimed",
  ).length;
  // Closing a loop because its finding vanished needs a complete read.
  const closeOnAbsence =
    input.rejectedFindings === 0 && parsedOpen === input.data.openFindings;
  if (!closeOnAbsence) {
    notices.push({
      kind: "findings-unreliable",
      parsedOpen,
      gridOpen: input.data.openFindings,
      rejected: input.rejectedFindings,
    });
  }
  const cells = Object.values(input.data.cellMap);
  const claimedSites = new Set<string>();
  const projects = [...input.data.projects]
    .sort((left, right) => left.slug.localeCompare(right.slug))
    .map((grid) =>
      planProject({
        grid,
        state: input.record.get(grid.slug.toLowerCase()) ?? null,
        findings: (findingsBySlug.get(grid.slug) ?? []).sort(
          (left, right) => left.fid - right.fid,
        ),
        cells: cells
          .filter((cell) => cell.slug === grid.slug)
          .sort((left, right) => left.analysis.localeCompare(right.analysis)),
        input,
        claimedSites,
        closeOnAbsence,
        notices,
      }),
    );
  return { projects, notices };
}

export interface GridPlanCounts {
  readonly projects: number;
  readonly creates: number;
  readonly statusChanges: number;
  readonly sources: number;
  readonly events: number;
  readonly findings: number;
  readonly checks: number;
  readonly tasks: number;
  readonly stageNotes: number;
  readonly loopCloses: number;
  readonly notices: Readonly<Record<string, number>>;
}

/** Writes the plan would make: zero everywhere means the record already matches the Grid. */
export function countGridPlan(plan: GridSyncPlan): GridPlanCounts {
  const events = plan.projects.flatMap((p) => p.events);
  const notices: Record<string, number> = {};
  for (const notice of plan.notices) {
    notices[notice.kind] = (notices[notice.kind] ?? 0) + 1;
  }
  return {
    projects: plan.projects.length,
    creates: plan.projects.filter((p) => p.create).length,
    statusChanges: plan.projects.filter((p) => p.statusBefore || p.archiveAfter)
      .length,
    sources: plan.projects.reduce((sum, p) => sum + p.attach.length, 0),
    events: events.length,
    findings: events.filter((e) => e.kind === "finding").length,
    checks: events.filter((e) => e.kind === "check").length,
    tasks: events.filter((e) => e.kind === "task").length,
    stageNotes: events.filter((e) => e.kind === "note").length,
    loopCloses: plan.projects.reduce((sum, p) => sum + p.closeLoops.length, 0),
    notices,
  };
}

export function gridPlanWrites(counts: GridPlanCounts): number {
  return (
    counts.creates +
    counts.statusChanges +
    counts.sources +
    counts.events +
    counts.loopCloses
  );
}
