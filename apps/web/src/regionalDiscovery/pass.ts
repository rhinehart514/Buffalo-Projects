import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

import { z } from "zod";

import type { RegionalDiscoveryEngine } from "./engine";
import {
  failureRule,
  integrationWorthInvestigating,
  isListingSource,
  isWorthReadingDatasetCategory,
  isWorthReadingType,
  OUT_DATASETS,
  socrataDatasetId,
  WORTH_READING_REVISION,
} from "./worthReading";

/**
 * The daily discovery pass (docs/runbooks/regional-discovery.md): clear the
 * queue of work the worth-reading rule rejects, take a fixed batch, re-read its
 * sources, resolve likely duplicates, and check the pass is done.
 */

const taskRowSchema = z.object({
  id: z.string(),
  source_url: z.string(),
  role: z.string(),
  reason: z.string(),
  evidence: z.string(),
});
const sourceRowSchema = z.object({
  url: z.string(),
  depth: z.number(),
  reason: z.string(),
  observations: z.number(),
});
const evidenceSchema = z.object({
  httpStatus: z.number().nullish(),
  recordIds: z.array(z.string()).optional(),
});

type TaskRow = z.infer<typeof taskRowSchema>;

function worthTypesBySource(engine: RegionalDiscoveryEngine): Set<string> {
  const sources = new Set<string>();
  for (const row of engine.store.db
    .prepare("SELECT DISTINCT source_url,type FROM records WHERE region=?")
    .all(engine.region.id)) {
    if (isWorthReadingType(String(row["type"]))) {
      sources.add(String(row["source_url"]));
    }
  }
  return sources;
}

function recordTypes(engine: RegionalDiscoveryEngine): Map<string, string> {
  const types = new Map<string, string>();
  for (const row of engine.store.db
    .prepare("SELECT id,type FROM records WHERE region=?")
    .all(engine.region.id)) {
    types.set(String(row["id"]), String(row["type"]));
  }
  return types;
}

/** Dataset id to catalog category, from the latest stored read of each open-data catalog page. */
function datasetCategories(
  engine: RegionalDiscoveryEngine,
): Map<string, string> {
  const categories = new Map<string, string>();
  const catalogSchema = z.object({
    results: z.array(
      z.object({
        resource: z.object({ id: z.string() }).optional(),
        classification: z
          .object({ domain_category: z.string().nullish() })
          .optional(),
      }),
    ),
  });
  for (const row of engine.store.db
    .prepare(
      `SELECT blob_path FROM observations WHERE status='ok' AND blob_path IS NOT NULL
       AND source_url LIKE '%/api/catalog/v1%' GROUP BY source_url HAVING observed_at=max(observed_at)`,
    )
    .all()) {
    const page = catalogSchema.safeParse(
      JSON.parse(
        gunzipSync(readFileSync(String(row["blob_path"]))).toString("utf8"),
      ),
    );
    if (!page.success) {
      continue;
    }
    for (const result of page.data.results) {
      const category = result.classification?.domain_category;
      if (result.resource && category) {
        categories.set(result.resource.id, category);
      }
    }
  }
  return categories;
}

function outDatasetCategory(
  url: string,
  categories: ReadonlyMap<string, string>,
): string | null {
  const id = socrataDatasetId(url);
  const correction = id ? OUT_DATASETS.get(id) : undefined;
  if (correction) {
    return `the corrections list (${correction})`;
  }
  const category = id ? categories.get(id) : undefined;
  return category && !isWorthReadingDatasetCategory(category) ? category : null;
}

/** Why the worth-reading rule rejects a pending task, or null to keep it. */
function rejection(
  task: TaskRow,
  source: z.infer<typeof sourceRowSchema> | undefined,
  worthSources: ReadonlySet<string>,
  types: ReadonlyMap<string, string>,
  categories: ReadonlyMap<string, string>,
): string | null {
  const category = outDatasetCategory(task.source_url, categories);
  if (category) {
    return `an open-data dataset in ${category}`;
  }
  const evidence = evidenceSchema.parse(JSON.parse(task.evidence));
  switch (task.role) {
    case "failure-investigation":
      return failureRule({
        url: task.source_url,
        reason: task.reason,
        httpStatus: evidence.httpStatus,
        depth: source?.depth ?? 0,
        observations: source?.observations ?? 0,
      });
    case "integration":
      return integrationWorthInvestigating(
        source?.depth ?? 0,
        source?.reason ?? "",
      )
        ? null
        : "not an API, feed or catalog";
    case "source-discovery":
      return worthSources.has(task.source_url) ||
        isListingSource(task.source_url, source?.depth ?? 0)
        ? null
        : "the source states nothing worth reading";
    case "relationship-discovery":
      return worthSources.has(task.source_url)
        ? null
        : "the source states nothing worth reading";
    case "opportunity-reasoning":
      return (evidence.recordIds ?? []).some((id) =>
        isWorthReadingType(types.get(id) ?? ""),
      )
        ? null
        : "the evidence states nothing worth reading";
    default:
      return null;
  }
}

export interface TriageSummary {
  revision: string;
  applied: boolean;
  filtered: Record<string, number>;
  kept: Record<string, number>;
  /** Open-data sources in an out category, set aside so cycles stop reading them. */
  deferredSources: number;
}

/**
 * Applies the worth-reading rule to every pending task. With apply, rejected
 * tasks move to status 'filtered' with the rule that rejected them; nothing is
 * deleted, and restoreFilteredTasks puts them back.
 */
export function triageTasks(
  engine: RegionalDiscoveryEngine,
  apply: boolean,
): TriageSummary {
  const { db } = engine.store;
  const tasks = z
    .array(taskRowSchema)
    .parse(
      db
        .prepare(
          "SELECT id,source_url,role,reason,evidence FROM tasks WHERE status='pending'",
        )
        .all(),
    );
  const sources = new Map(
    z
      .array(sourceRowSchema)
      .parse(
        db
          .prepare(
            "SELECT url,depth,reason,observations FROM sources WHERE region=?",
          )
          .all(engine.region.id),
      )
      .map((row) => [row.url, row]),
  );
  const worthSources = worthTypesBySource(engine);
  const types = recordTypes(engine);
  const categories = datasetCategories(engine);
  const summary: TriageSummary = {
    revision: WORTH_READING_REVISION,
    applied: apply,
    filtered: {},
    kept: {},
    deferredSources: 0,
  };
  const filter = db.prepare(
    "UPDATE tasks SET status='filtered',result=? WHERE id=? AND status='pending'",
  );
  const defer = db.prepare(
    "UPDATE sources SET status='deferred',last_error=? WHERE url=? AND status<>'deferred'",
  );
  engine.store.transaction(() => {
    for (const source of sources.values()) {
      const category = outDatasetCategory(source.url, categories);
      if (category) {
        summary.deferredSources++;
        if (apply) {
          defer.run(`worth-reading: ${category}`, source.url);
        }
      }
    }
    for (const task of tasks) {
      const rule = rejection(
        task,
        sources.get(task.source_url),
        worthSources,
        types,
        categories,
      );
      if (!rule) {
        summary.kept[task.role] = (summary.kept[task.role] ?? 0) + 1;
        continue;
      }
      const key = `${task.role}: ${rule}`;
      summary.filtered[key] = (summary.filtered[key] ?? 0) + 1;
      if (apply) {
        filter.run(
          JSON.stringify({ filtered: rule, revision: WORTH_READING_REVISION }),
          task.id,
        );
      }
    }
  });
  return summary;
}

/** The way back from triage: filtered tasks return to pending and set-aside sources are read again. */
export function restoreFilteredTasks(engine: RegionalDiscoveryEngine) {
  const { db } = engine.store;
  return {
    tasks: Number(
      db
        .prepare(
          "UPDATE tasks SET status='pending',result=NULL WHERE status='filtered'",
        )
        .run().changes,
    ),
    sources: Number(
      db
        .prepare(
          "UPDATE sources SET status='pending',last_error=NULL,next_due=0 WHERE status='deferred' AND last_error LIKE 'worth-reading: %'",
        )
        .run().changes,
    ),
  };
}

export interface PassBatch {
  startedAt: string;
  taskIds: string[];
  sources: string[];
}

/** The oldest failed reads plus the candidates from the most productive sources. */
export function selectBatch(
  engine: RegionalDiscoveryEngine,
  options: { failures?: number; candidates?: number; now?: Date } = {},
): PassBatch {
  const { db } = engine.store;
  const failures = db
    .prepare(
      "SELECT id,source_url FROM tasks WHERE status='pending' AND role='failure-investigation' ORDER BY created_at ASC LIMIT ?",
    )
    .all(options.failures ?? 25);
  const candidates = db
    .prepare(
      `SELECT t.id,t.source_url FROM tasks t LEFT JOIN sources s ON s.url=t.source_url
       WHERE t.status='pending' AND t.role IN ('integration','source-discovery')
       ORDER BY coalesce(s.gain,0) DESC,t.created_at ASC LIMIT ?`,
    )
    .all(options.candidates ?? 25);
  const rows = [...failures, ...candidates];
  return {
    startedAt: (options.now ?? new Date()).toISOString(),
    taskIds: rows.map((row) => String(row["id"])),
    sources: [...new Set(rows.map((row) => String(row["source_url"])))],
  };
}

export const passBatchSchema = z.object({
  startedAt: z.string(),
  taskIds: z.array(z.string()),
  sources: z.array(z.string()),
});

export function likelyDuplicates(engine: RegionalDiscoveryEngine, limit = 200) {
  return engine.store.db
    .prepare(
      `SELECT r.id,r.type,r.title,r.canonical_url,r.source_url,r.first_seen,r.last_seen FROM records r
       LEFT JOIN record_resolutions d ON d.record_id=r.id
       WHERE r.region=? AND r.baseline_match=2 AND d.record_id IS NULL
       ORDER BY r.first_seen ASC LIMIT ?`,
    )
    .all(engine.region.id, limit);
}

export const resolutionSchema = z.discriminatedUnion("decision", [
  z.object({
    recordId: z.string().min(1),
    decision: z.literal("same"),
    sameAs: z.url(),
    reason: z.string().min(1).max(2000),
  }),
  z.object({
    recordId: z.string().min(1),
    decision: z.literal("different"),
    reason: z.string().min(1).max(2000),
  }),
]);
export type Resolution = z.infer<typeof resolutionSchema>;

/**
 * Records that a likely duplicate is the same as a live record or a different
 * thing. Nothing is merged or deleted; the record keeps its evidence and the
 * decision can be undone.
 */
export function resolveDuplicate(
  engine: RegionalDiscoveryEngine,
  input: Resolution,
  now = new Date(),
) {
  const resolution = resolutionSchema.parse(input);
  const record = engine.store.db
    .prepare("SELECT baseline_match FROM records WHERE id=? AND region=?")
    .get(resolution.recordId, engine.region.id);
  if (!record) {
    throw new Error(`No record ${resolution.recordId}`);
  }
  if (Number(record["baseline_match"]) !== 2) {
    throw new Error(
      `Record ${resolution.recordId} is not a likely duplicate (its title does not match a live record)`,
    );
  }
  engine.store.db
    .prepare(
      "INSERT OR REPLACE INTO record_resolutions(record_id,decision,same_as,reason,decided_at) VALUES(?,?,?,?,?)",
    )
    .run(
      resolution.recordId,
      resolution.decision,
      resolution.decision === "same" ? resolution.sameAs : null,
      resolution.reason,
      now.toISOString(),
    );
  return { ...resolution, decidedAt: now.toISOString() };
}

export function undoResolution(
  engine: RegionalDiscoveryEngine,
  recordId: string,
): boolean {
  return (
    Number(
      engine.store.db
        .prepare("DELETE FROM record_resolutions WHERE record_id=?")
        .run(recordId).changes,
    ) > 0
  );
}

export interface PassCheck {
  name: string;
  pass: boolean;
  detail: string;
}

/** The automated parts of the pass's definition of done. */
export function checkPass(
  engine: RegionalDiscoveryEngine,
  batch: PassBatch,
): { pass: boolean; checks: PassCheck[] } {
  const { db } = engine.store;
  const unresolved = Number(
    db
      .prepare(
        `SELECT count(*) AS n FROM records r LEFT JOIN record_resolutions d ON d.record_id=r.id
         WHERE r.region=? AND r.baseline_match=2 AND d.record_id IS NULL`,
      )
      .get(engine.region.id)?.["n"],
  );
  const pending = batch.taskIds.filter((id) =>
    db.prepare("SELECT 1 FROM tasks WHERE id=? AND status='pending'").get(id),
  );
  const unread = batch.sources.filter(
    (url) =>
      !db
        .prepare(
          "SELECT 1 FROM observations WHERE source_url=? AND observed_at>=?",
        )
        .get(url, batch.startedAt),
  );
  const checks: PassCheck[] = [
    {
      name: "No unresolved likely duplicates",
      pass: unresolved === 0,
      detail: `${unresolved} unresolved`,
    },
    {
      name: "Every batch task has a decision",
      pass: pending.length === 0,
      detail: `${batch.taskIds.length - pending.length} of ${batch.taskIds.length} decided`,
    },
    {
      name: "Every batch source was re-read during the pass",
      pass: unread.length === 0,
      detail: unread.length
        ? `not re-read: ${unread.slice(0, 5).join(", ")}${unread.length > 5 ? ` and ${unread.length - 5} more` : ""}`
        : `${batch.sources.length} re-read`,
    },
  ];
  return { pass: checks.every((check) => check.pass), checks };
}

/** The live public index, read through the same public API and MCP everyone uses. */
export interface LiveIndex {
  events(
    query: string,
    from: string,
    to: string,
  ): Promise<
    { id: string; name: string; startDate: string; feedId?: string }[]
  >;
  jobs(
    query: string,
  ): Promise<{ id: string; title: string; employer?: string; url: string }[]>;
}

const comparable = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const searchWords = (title: string) =>
  comparable(title)
    .split(" ")
    .filter((word) => word.length > 2)
    .join(" ")
    .slice(0, 120) || title.slice(0, 120);
const shiftDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

const duplicateDataSchema = z
  .object({
    dtstart: z.string().optional(),
    startDate: z.string().optional(),
    hiringOrganization: z
      .union([
        z.string().transform((name) => ({ name })),
        z.object({ name: z.string().optional() }),
      ])
      .optional(),
  })
  .loose();

/**
 * Proposes a decision for each likely duplicate from the live index: an event
 * with the same name within a day is the same; an earlier or later occurrence
 * of a series is different; a job with the same title and employer is the
 * same. Anything else goes to review. Nothing is applied here.
 */
export async function proposeDuplicateResolutions(
  engine: RegionalDiscoveryEngine,
  live: LiveIndex,
  today: string,
) {
  const resolutions: Resolution[] = [];
  const review: {
    recordId: string;
    title: string;
    type: string;
    why: string;
  }[] = [];
  for (const row of likelyDuplicates(engine, 500)) {
    const recordId = String(row["id"]);
    const title = String(row["title"]);
    const type = String(row["type"]);
    const stored = engine.store.db
      .prepare("SELECT data FROM records WHERE id=?")
      .get(recordId);
    const data = duplicateDataSchema.parse(
      JSON.parse(String(stored?.["data"] ?? "{}")),
    );
    if (/event$/i.test(type)) {
      const start = (data.dtstart ?? data.startDate ?? "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
        review.push({ recordId, title, type, why: "no start date" });
        continue;
      }
      const near = await live.events(
        searchWords(title),
        shiftDays(start, -1),
        shiftDays(start, 1),
      );
      const hit = near.find(
        (event) =>
          comparable(event.name) === comparable(title) &&
          Math.abs(Date.parse(event.startDate) - Date.parse(start)) <=
            86_400_000,
      );
      if (hit) {
        resolutions.push({
          recordId,
          decision: "same",
          sameAs: `https://buffaloprojects.com/events/${hit.id}`,
          reason: `Same name and date (${hit.startDate}) as the live event${hit.feedId ? ` from ${hit.feedId}` : ""}`,
        });
      } else if (start < today) {
        resolutions.push({
          recordId,
          decision: "different",
          reason: `An earlier occurrence on ${start} of a series whose name matches a live event; the live index has no event with this name on that date`,
        });
      } else {
        const ahead = await live.events(
          searchWords(title),
          today,
          "2099-12-31",
        );
        const name = comparable(title);
        let last: string | undefined;
        for (const event of ahead) {
          if (
            comparable(event.name) === name &&
            (last === undefined || event.startDate > last)
          ) {
            last = event.startDate;
          }
        }
        if (last && last < start) {
          resolutions.push({
            recordId,
            decision: "different",
            reason: `A later occurrence on ${start}, past the live calendar's last listed date for this series (${last}); not yet in the index, so not a duplicate`,
          });
        } else {
          review.push({
            recordId,
            title,
            type,
            why: `upcoming on ${start}, and no live event has this name on this date`,
          });
        }
      }
      continue;
    }
    if (type === "JobPosting") {
      const employer = data.hiringOrganization?.name;
      const hit = employer
        ? (await live.jobs(searchWords(title))).find(
            (job) =>
              comparable(job.title) === comparable(title) &&
              comparable(job.employer ?? "") === comparable(employer),
          )
        : undefined;
      if (hit) {
        resolutions.push({
          recordId,
          decision: "same",
          sameAs: hit.url,
          reason: `Same title and employer (${employer}) as live job ${hit.id}`,
        });
      } else {
        review.push({
          recordId,
          title,
          type,
          why: "no live job with this title and employer",
        });
      }
      continue;
    }
    review.push({
      recordId,
      title,
      type,
      why: `a ${type} record needs an agent to judge`,
    });
  }
  return { resolutions, review };
}
