import {
  actorSchema,
  RECORD_LIMITS,
  recordEventSchema,
  recordLoopSchema,
  recordProjectSchema,
  recordSourceSchema,
  type EventInput,
  type ProjectStatus,
  type RecordEvent,
} from "@buffalo/schema";
import { z } from "zod";

import {
  countGridPlan,
  GRID_TOOL_PREFIX,
  gridDataSchema,
  parseGridFindings,
  planGridSync,
  type GridPlanCounts,
  type GridProjectPlan,
  type GridRecordState,
  type GridSyncPlan,
} from "./gridSync";

/**
 * Runs the Automation Grid connector as an agent like any other: it reads
 * the Grid over HTTP, reads and writes the record only through the public
 * API with its own key, and never touches storage.
 */

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export class GridSyncHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    message: string,
  ) {
    super(message);
    this.name = "GridSyncHttpError";
  }
}

const errorBodySchema = z
  .object({ error: z.string().optional(), code: z.string().optional() })
  .catch({});

const selfSchema = z.object({ actor: actorSchema });

const RETRY_DELAYS_MS = [250, 1000, 3000];
const MAX_THROTTLED_WAITS = 20;

export interface RecordApi {
  readonly keyId: string;
  call<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    schema: z.ZodType<T>,
    body?: RecordWrite,
  ): Promise<T>;
}

/** Every body the sync sends: the public API's own inputs, nothing else. */
export type RecordWrite =
  | {
      readonly name: string;
      readonly line: string;
      readonly status: ProjectStatus;
    }
  | { readonly expectedRevision: number; readonly status: ProjectStatus }
  | {
      readonly kind: "tool" | "site";
      readonly ref: string;
      readonly label: string;
    }
  | {
      readonly action: "close";
      readonly outcome: "done" | "dropped";
      readonly evidence: readonly string[];
    }
  | { readonly events: readonly EventInput[] };

/** Same request, same clientIds, a few times: the record makes the repeats no-ops. */
export function recordApi(options: {
  readonly baseUrl: string;
  readonly token: string;
  readonly fetch?: Fetch;
  readonly sleep?: (ms: number) => Promise<void>;
}): RecordApi {
  const keyId = /^bpk_([A-Za-z0-9]{6,32})\.[A-Za-z0-9_-]{20,64}$/u.exec(
    options.token,
  )?.[1];
  if (!keyId) {
    throw new Error(
      "BUFFALO_TOKEN must be an agent key (bpk_<id>.<secret>) so reruns stay idempotent",
    );
  }
  const send = options.fetch ?? fetch;
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const base = options.baseUrl.replace(/\/+$/u, "");
  return {
    keyId,
    async call(method, path, schema, body) {
      let throttled = 0;
      for (let attempt = 0; ; attempt += 1) {
        let response: Response | null = null;
        try {
          response = await send(`${base}${path}`, {
            method,
            headers: {
              Authorization: `Bearer ${options.token}`,
              "Content-Type": "application/json",
            },
            body: body ? JSON.stringify(body) : undefined,
          });
        } catch (error) {
          if (attempt >= RETRY_DELAYS_MS.length) {
            throw error;
          }
        }
        if (response) {
          const payload: unknown = await response.json().catch(() => null);
          if (response.ok) {
            return schema.parse(payload);
          }
          const problem = errorBodySchema.parse(payload);
          if (response.status === 429 && throttled < MAX_THROTTLED_WAITS) {
            // A budget refills on its own: wait as long as the server says.
            throttled += 1;
            attempt -= 1;
            const seconds = Number(response.headers.get("Retry-After"));
            await sleep(
              Math.min(
                Number.isFinite(seconds) && seconds > 0 ? seconds : 5,
                60,
              ) * 1000,
            );
            continue;
          }
          const busy =
            response.status === 429 ||
            response.status >= 500 ||
            (response.status === 409 && !problem.code);
          if (!busy || attempt >= RETRY_DELAYS_MS.length) {
            throw new GridSyncHttpError(
              response.status,
              problem.code ?? null,
              `${method} ${path}: ${response.status} ${problem.error ?? ""}`.trim(),
            );
          }
        }
        await sleep(RETRY_DELAYS_MS[attempt] ?? 3000);
      }
    },
  };
}

/* Reading. */

export async function readGrid(gridUrl: string, send: Fetch = fetch) {
  const base = gridUrl.replace(/\/+$/u, "");
  const [dataResponse, findingsResponse] = await Promise.all([
    send(`${base}/data`),
    send(`${base}/findings`),
  ]);
  if (!dataResponse.ok || !findingsResponse.ok) {
    throw new Error(
      `The Grid answered ${dataResponse.status} for /data and ${findingsResponse.status} for /findings`,
    );
  }
  const data = gridDataSchema.parse(await dataResponse.json());
  const { findings, rejected } = parseGridFindings(
    await findingsResponse.text(),
  );
  return { data, findings, rejected };
}

const portfolioSchema = z.object({
  projects: z
    .array(z.object({ project: z.object({ id: z.string() }).loose() }).loose())
    .max(1000),
});
const briefSchema = z.object({
  project: recordProjectSchema,
  sources: z.array(recordSourceSchema),
  openLoops: z.array(recordLoopSchema),
});
const eventsPageSchema = z.object({
  events: z.array(recordEventSchema),
  next: z.string().nullable(),
});

const query = (params: Record<string, string>) =>
  new URLSearchParams(params).toString();

async function readEvents(api: RecordApi, projectId: string) {
  const events: RecordEvent[] = [];
  let before: string | null = null;
  do {
    const page: z.infer<typeof eventsPageSchema> = await api.call(
      "GET",
      `/api/projects/${encodeURIComponent(projectId)}/events?${query(before ? { limit: "200", before } : { limit: "200" })}`,
      eventsPageSchema,
    );
    events.push(...page.events);
    before = page.next;
  } while (before);
  return events;
}

/**
 * Every project the key reaches, through the portfolio and each brief: one
 * request per path, so a run stays inside per-path rate limits. A Grid
 * project is the one holding its `tool:automation-grid/<slug>` source.
 */
export async function readRecord(api: RecordApi): Promise<{
  record: Map<string, GridRecordState>;
  siteHolders: Map<string, string>;
}> {
  const portfolio = await api.call("GET", "/api/projects", portfolioSchema);
  const record = new Map<string, GridRecordState>();
  const siteHolders = new Map<string, string>();
  const toolPrefix = `tool:${GRID_TOOL_PREFIX}`;
  for (const row of portfolio.projects) {
    const brief = await api.call(
      "GET",
      `/api/projects/${encodeURIComponent(row.project.id)}`,
      briefSchema,
    );
    for (const source of brief.sources) {
      if (source.kind === "site") {
        siteHolders.set(source.key, brief.project.id);
      }
    }
    const tool = brief.sources.find((source) =>
      source.key.startsWith(toolPrefix),
    );
    if (tool) {
      record.set(tool.key.slice(toolPrefix.length), {
        project: brief.project,
        sources: brief.sources,
        openLoops: brief.openLoops,
        events: await readEvents(api, brief.project.id),
      });
    }
  }
  return { record, siteHolders };
}

/* Writing. */

const projectResponseSchema = z.object({ project: recordProjectSchema });
const sourceResponseSchema = z.object({ source: recordSourceSchema });
const loopResponseSchema = z.object({ loop: recordLoopSchema });
const eventsResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      clientId: z.string(),
      outcome: z.enum(["recorded", "duplicate"]),
    }),
  ),
});

export interface GridApplyResult {
  readonly created: number;
  readonly statusChanges: number;
  readonly sources: number;
  readonly recorded: number;
  readonly duplicates: number;
  readonly loopsClosed: number;
  readonly taken: readonly string[];
  /** Per project, what did not happen and why. Non-empty means a partial failure. */
  readonly remaining: readonly string[];
}

function batches<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    out.push(items.slice(index, index + size));
  }
  return out;
}

async function applyProject(
  api: RecordApi,
  plan: GridProjectPlan,
  tally: {
    created: number;
    statusChanges: number;
    sources: number;
    recorded: number;
    duplicates: number;
    loopsClosed: number;
    taken: string[];
  },
): Promise<string[]> {
  let projectId = plan.projectId;
  let revision = plan.revision;
  if (plan.create) {
    // Not retried: a create has no clientId, and a repeat would duplicate the project.
    const created = await api
      .call("POST", "/api/projects", projectResponseSchema, plan.create)
      .catch((error: Error) => {
        throw new Error(`create: ${String(error)}`);
      });
    projectId = created.project.id;
    revision = created.project.revision;
    tally.created += 1;
  }
  if (!projectId) {
    return ["no project id"];
  }
  const id = projectId;
  const patchStatus = async (status: "active" | "paused" | "archived") => {
    const current =
      revision ??
      (await api.call("GET", `/api/projects/${id}`, briefSchema)).project
        .revision;
    const patched = await api.call(
      "PATCH",
      `/api/projects/${id}`,
      projectResponseSchema,
      { expectedRevision: current, status },
    );
    revision = patched.project.revision;
    tally.statusChanges += 1;
  };

  for (const source of plan.attach) {
    try {
      await api.call(
        "POST",
        `/api/projects/${id}/sources`,
        sourceResponseSchema,
        source,
      );
      tally.sources += 1;
    } catch (error) {
      if (
        error instanceof GridSyncHttpError &&
        error.code === "taken" &&
        source.kind === "site"
      ) {
        tally.taken.push(`${plan.slug}: ${source.ref}`);
        continue;
      }
      // Without its tool source the project cannot be found again: stop here.
      return [
        `attach ${source.kind} ${source.ref}: ${String(error)}`,
        "everything after it",
      ];
    }
  }
  const remaining: string[] = [];
  if (plan.statusBefore) {
    await patchStatus(plan.statusBefore).catch((error: Error) => {
      remaining.push(`status ${plan.statusBefore}: ${String(error)}`);
    });
  }
  for (const close of plan.closeLoops) {
    try {
      await api.call(
        "POST",
        `/api/projects/${id}/loops/${close.loopId}`,
        loopResponseSchema,
        { action: "close", outcome: close.outcome, evidence: [] },
      );
      tally.loopsClosed += 1;
    } catch (error) {
      // Someone closed it first: the outcome stands.
      if (!(error instanceof GridSyncHttpError && error.code === "conflict")) {
        remaining.push(`close loop ${close.loopId}: ${String(error)}`);
      }
    }
  }
  const unsent: EventInput[] = [];
  for (const batch of batches(plan.events, RECORD_LIMITS.eventsPerWrite)) {
    try {
      const written = await api.call(
        "POST",
        `/api/projects/${id}/events`,
        eventsResponseSchema,
        { events: batch },
      );
      for (const result of written.results) {
        if (result.outcome === "recorded") {
          tally.recorded += 1;
        } else {
          tally.duplicates += 1;
        }
      }
    } catch (error) {
      unsent.push(...batch);
      remaining.push(
        `${batch.length} events (${batch[0]?.clientId} …): ${String(error)}`,
      );
    }
  }
  if (plan.archiveAfter) {
    if (unsent.length) {
      remaining.push("archive: waits until every event is recorded");
    } else {
      await patchStatus("archived").catch((error: Error) => {
        remaining.push(`archive: ${String(error)}`);
      });
    }
  }
  return remaining;
}

export async function applyGridPlan(
  api: RecordApi,
  plan: GridSyncPlan,
): Promise<GridApplyResult> {
  const tally = {
    created: 0,
    statusChanges: 0,
    sources: 0,
    recorded: 0,
    duplicates: 0,
    loopsClosed: 0,
    taken: [] as string[],
  };
  const remaining: string[] = [];
  for (const project of plan.projects) {
    const left = await applyProject(api, project, tally).catch(
      (error: Error) => [String(error), "everything after it"],
    );
    remaining.push(...left.map((line) => `${project.slug}: ${line}`));
  }
  return { ...tally, remaining };
}

export interface GridSyncRun {
  readonly plan: GridSyncPlan;
  readonly counts: GridPlanCounts;
  readonly applied: GridApplyResult | null;
}

export async function runGridSync(options: {
  readonly gridUrl: string;
  readonly apiUrl: string;
  readonly token: string;
  readonly apply: boolean;
  readonly now?: Date;
  readonly fetch?: Fetch;
  readonly gridFetch?: Fetch;
  readonly sleep?: (ms: number) => Promise<void>;
}): Promise<GridSyncRun> {
  const api = recordApi({
    baseUrl: options.apiUrl,
    token: options.token,
    fetch: options.fetch,
    sleep: options.sleep,
  });
  const self = await api.call("GET", "/api/agent-keys/self", selfSchema);
  if (self.actor.kind !== "agent") {
    throw new Error(
      "BUFFALO_TOKEN must be an agent key, not a person's session",
    );
  }
  const grid = await readGrid(options.gridUrl, options.gridFetch ?? fetch);
  const { record, siteHolders } = await readRecord(api);
  const plan = planGridSync({
    data: grid.data,
    findings: grid.findings,
    rejectedFindings: grid.rejected,
    record,
    siteHolders,
    self: self.actor,
    now: options.now ?? new Date(),
  });
  return {
    plan,
    counts: countGridPlan(plan),
    applied: options.apply ? await applyGridPlan(api, plan) : null,
  };
}
