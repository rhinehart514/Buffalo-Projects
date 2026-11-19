import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import { z } from "zod";

import { acquireSource, type AcquisitionResult } from "./acquire";
import { prioritizeLinks } from "./frontier";
import { canonicalUrl, stableHash } from "./graph";
import {
  EXTRACTOR_REVISION,
  extractDocument,
  type Extraction,
  type SourceDocument,
} from "./integrations";
import { projectObservation } from "./projectionWriter";
import { applyRecipe, recipeSchema } from "./recipes";
import type { DiscoveryStore } from "./store";
import {
  failureRule,
  integrationWorthInvestigating,
  isListingSource,
  isRateLimited,
  isWorthReadingType,
  RATE_LIMIT_PARK_MS,
} from "./worthReading";

export interface Region {
  id: string;
  name: string;
  terms: readonly string[];
  seeds: readonly string[];
}
export interface Baseline {
  observedAt: string;
  urls: string[];
  entityNames: string[];
  complete: boolean;
  recordTitles?: string[];
  counts: Record<string, number>;
  limitations: string[];
}
interface SourceRow {
  url: string;
  region: string;
  parent: string | null;
  depth: number;
  reason: string;
  mechanism: string | null;
  attempts: number;
  failures: number;
  observations: number;
  gain: number;
  cost_ms: number;
  etag: string | null;
  modified: string | null;
  next_due: number;
}
export interface CycleOptions {
  maxSources?: number;
  maxDepth?: number;
  maxFrontier?: number;
  refreshMs?: number;
  now?: () => number;
  acquire?: typeof acquireSource;
  extract?: typeof extractDocument;
  force?: boolean;
  /** Re-read exactly these known sources, in order, instead of choosing by priority. */
  urls?: readonly string[];
}
export interface CycleSummary {
  runId: string;
  startedAt: string;
  endedAt: string;
  attempted: number;
  ok: number;
  notModified: number;
  failed: number;
  blocked: number;
  requests: number;
  bytes: number;
  durationMs: number;
  newSources: number;
  newRecords: number;
  changedRecords: number;
  unchangedRecords: number;
  outsideRegion: number;
  baselineMatches: number;
  comparisonUnseen: number;
  possibleDuplicates: number;
  types: Record<string, number>;
  baselineComplete: boolean;
  monetaryCostUsd: null;
  costNote: string;
}
const json = <T>(value: T) => JSON.stringify(value);

export class RegionalDiscoveryEngine {
  constructor(
    readonly store: DiscoveryStore,
    readonly region: Region,
    readonly artifactDir: string,
  ) {
    mkdirSync(artifactDir, { recursive: true });
    const identity = store.db
      .prepare("SELECT value FROM metadata WHERE key='region'")
      .get();
    if (identity && identity["value"] !== region.id) {
      throw new Error("Use a separate state directory for each geography");
    }
    store.db
      .prepare("INSERT OR IGNORE INTO metadata VALUES('region',?)")
      .run(region.id);
    const extractorRevision = EXTRACTOR_REVISION;
    const previousRevision = store.db
      .prepare("SELECT value FROM metadata WHERE key='extractor-revision'")
      .get();
    if (previousRevision?.["value"] !== extractorRevision) {
      store.db
        .prepare("UPDATE sources SET etag=NULL,modified=NULL,next_due=0")
        .run();
      store.db
        .prepare(
          "INSERT OR REPLACE INTO metadata VALUES('extractor-revision',?)",
        )
        .run(extractorRevision);
    }
  }
  setBaseline(baseline: Baseline) {
    this.store.db
      .prepare("INSERT OR REPLACE INTO metadata VALUES (?,?)")
      .run(`baseline:${this.region.id}`, json(baseline));
  }
  getBaseline(): Baseline | null {
    const row = this.store.db
      .prepare("SELECT value FROM metadata WHERE key=?")
      .get(`baseline:${this.region.id}`);
    return row ? (JSON.parse(String(row["value"])) as Baseline) : null;
  }
  addSource(
    url: string,
    parent: string | null,
    reason: string,
    depth = 0,
    maxFrontier = 5000,
  ): boolean {
    const canonical = canonicalUrl(url, parent ?? undefined);
    if (!canonical || depth > 8) {
      return false;
    }
    const parsed = new URL(canonical);
    if (
      /\.(?:png|jpg|jpeg|gif|svg|webp|mp4|woff2?|zip|exe|dmg|css|js)$/i.test(
        parsed.pathname,
      ) ||
      /(?:login|logout|signout|wp-admin|cart|checkout)/i.test(parsed.pathname)
    ) {
      return false;
    }
    if (
      this.store.db.prepare("SELECT 1 FROM sources WHERE url=?").get(canonical)
    ) {
      return false;
    }
    const count = this.store.db
      .prepare(
        "SELECT count(*) AS n FROM sources WHERE region=? AND attempts=0 AND status='pending' ",
      )
      .get(this.region.id);
    if (Number(count?.["n"]) >= maxFrontier) {
      if (!/api|feed|catalog|metadata|sitemap/i.test(reason)) {
        return false;
      }
      const displaced = this.store.db
        .prepare(
          "SELECT url FROM sources WHERE region=? AND attempts=0 AND status='pending' AND reason NOT LIKE '%api%' AND reason NOT LIKE '%feed%' AND reason NOT LIKE '%catalog%' AND reason NOT LIKE '%metadata%' AND reason NOT LIKE '%sitemap%' ORDER BY depth DESC,created_at ASC LIMIT 1",
        )
        .get(this.region.id);
      if (!displaced) {
        return false;
      }
      this.store.db
        .prepare("UPDATE sources SET status='deferred' WHERE url=?")
        .run(String(displaced["url"]));
    }
    return (
      Number(
        this.store.db
          .prepare(
            "INSERT OR IGNORE INTO sources(url,region,parent,reason,depth,created_at) VALUES(?,?,?,?,?,?)",
          )
          .run(
            canonical,
            this.region.id,
            parent,
            reason,
            depth,
            new Date().toISOString(),
          ).changes,
      ) > 0
    );
  }
  seed() {
    for (const url of this.region.seeds) {
      this.addSource(url, null, "region seed");
    }
  }
  task<T>(source: string, role: string, reason: string, evidence: T) {
    const id = stableHash({ source, role, reason });
    this.store.db
      .prepare(
        "INSERT OR IGNORE INTO tasks(id,source_url,role,reason,evidence,created_at) VALUES(?,?,?,?,?,?)",
      )
      .run(id, source, role, reason, json(evidence), new Date().toISOString());
  }
  private selectSource(now: number, step: number): SourceRow | undefined {
    // One fifth of capacity is reserved for untried branches; the rest rewards observed gain per second.
    const order =
      step % 5 === 0
        ? "attempts ASC, depth ASC, created_at ASC"
        : `((gain+1.0)/(1.0+cost_ms/1000.0)/(1+failures) + CASE WHEN mechanism IS NOT NULL THEN 1 ELSE 0 END +
      CASE WHEN reason LIKE '%api%' THEN 6 WHEN reason LIKE '%catalog%' OR reason LIKE '%metadata%' THEN 4 WHEN reason LIKE '%feed%' OR reason LIKE '%sitemap%' THEN 2 ELSE 0 END) DESC, attempts ASC, depth ASC`;
    return this.store.db
      .prepare(
        `SELECT * FROM sources WHERE region=? AND status<>'deferred' AND next_due<=? ORDER BY ${order} LIMIT 1`,
      )
      .get(this.region.id, now) as SourceRow | undefined;
  }
  async cycle(options: CycleOptions = {}): Promise<CycleSummary> {
    const clock = options.now ?? Date.now;
    const started = clock();
    const runId = randomUUID();
    // Lease is durable across processes and expires after bounded cycles; a second worker cannot race publication.
    this.store.transaction(() => {
      const row = this.store.cycleLease();
      if (
        row &&
        Number(
          z
            .object({ until: z.number() })
            .parse(JSON.parse(String(row["value"]))).until,
        ) > started
      ) {
        throw new Error("Discovery cycle already running");
      }
      this.store.setCycleLease(runId, started + 3600000);
      this.store.db
        .prepare("INSERT INTO runs(id,started_at) VALUES(?,?)")
        .run(runId, new Date(started).toISOString());
    });
    const baseline = this.getBaseline();
    const baselineUrls = new Set(
      (baseline?.urls ?? []).flatMap((url) => {
        const c = canonicalUrl(url);
        return c ? [c] : [];
      }),
    );
    const baselineTitles = new Set(baseline?.recordTitles ?? []);
    const summary: CycleSummary = {
      runId,
      startedAt: new Date(started).toISOString(),
      endedAt: "",
      attempted: 0,
      ok: 0,
      notModified: 0,
      failed: 0,
      blocked: 0,
      requests: 0,
      bytes: 0,
      durationMs: 0,
      newSources: 0,
      newRecords: 0,
      changedRecords: 0,
      unchangedRecords: 0,
      outsideRegion: 0,
      baselineMatches: 0,
      comparisonUnseen: 0,
      possibleDuplicates: 0,
      types: {},
      baselineComplete: baseline?.complete ?? false,
      monetaryCostUsd: null,
      costNote:
        "No paid provider calls. Requests, bytes and wall time measured; compute, bandwidth, agent and maintenance monetary costs not priced. Comparison-unseen is relative to the saved public API baseline, not proof of unique real-world information or buyer value.",
    };
    if (options.force) {
      this.store.db
        .prepare("UPDATE sources SET next_due=0 WHERE region=?")
        .run(this.region.id);
    }
    const processed = new Set<string>();
    try {
      const steps = options.urls?.length ?? options.maxSources ?? 40;
      for (let step = 0; step < steps; step++) {
        const source = options.urls
          ? (this.store.db
              .prepare("SELECT * FROM sources WHERE url=? AND region=?")
              .get(options.urls[step]!, this.region.id) as
              | SourceRow
              | undefined)
          : this.selectSource(clock(), step);
        // A named list skips unknown or repeated URLs; priority selection stops at the first repeat.
        if (!source || processed.has(source.url)) {
          if (options.urls) {
            continue;
          }
          break;
        }
        processed.add(source.url);
        const acquireStarted = clock();
        const result: AcquisitionResult = await (
          options.acquire ?? acquireSource
        )(source.url, {
          etag: source.etag ?? undefined,
          lastModified: source.modified ?? undefined,
          timeoutMs: 15000,
          maxBytes: 3_000_000,
        }).catch(
          (cause: unknown): AcquisitionResult => ({
            url: source.url,
            status: "failed",
            observedAt: new Date(clock()).toISOString(),
            bytes: 0,
            durationMs: clock() - acquireStarted,
            requests: 0,
            reason: cause instanceof Error ? cause.message : String(cause),
          }),
        );
        summary.attempted++;
        summary.requests += result.requests;
        summary.bytes += result.bytes;
        let extraction: Extraction | undefined;
        let error = result.reason;
        let contentHash: string | null = null;
        let blobPath: string | null = null;
        if (result.status === "ok" && result.body !== undefined) {
          contentHash = stableHash(result.body);
          blobPath = join(this.artifactDir, `${contentHash}.txt.gz`);
          if (!existsSync(blobPath)) {
            writeFileSync(blobPath, gzipSync(result.body), { mode: 0o600 });
          }
          try {
            const doc: SourceDocument = {
              url: result.url,
              body: result.body,
              contentType: result.contentType ?? "",
              observedAt: result.observedAt,
            };
            const recipe = this.store.db
              .prepare(
                "SELECT definition FROM recipes WHERE source_url=? ORDER BY version DESC LIMIT 1",
              )
              .get(source.url);
            extraction = recipe
              ? applyRecipe(
                  doc,
                  recipeSchema.parse(JSON.parse(String(recipe["definition"]))),
                )
              : (options.extract ?? extractDocument)(doc);
          } catch (cause) {
            error = cause instanceof Error ? cause.message : String(cause);
          }
        }
        const status = extraction
          ? "ok"
          : result.status === "ok"
            ? "failed"
            : result.status;
        const observationId = randomUUID();
        let gain = 0;
        this.store.transaction(() => {
          this.store.db
            .prepare(
              "INSERT INTO observations (id,run_id,source_url,observed_at,status,http_status,content_hash,blob_path,mechanism,complete,bytes,duration_ms,requests,reason) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            )
            .run(
              observationId,
              runId,
              source.url,
              result.observedAt,
              status,
              result.httpStatus ?? null,
              contentHash,
              blobPath,
              extraction?.mechanism ?? null,
              extraction?.complete ? 1 : 0,
              result.bytes,
              result.durationMs,
              result.requests,
              error ?? null,
            );
          this.store.db
            .prepare(
              "INSERT INTO observation_context (observation_id,response_url,content_type) VALUES(?,?,?)",
            )
            .run(observationId, result.url, result.contentType ?? "");
          if (extraction) {
            summary.ok++;
            const projection = projectObservation(this.store, {
              records: extraction.records,
              responseUrl: result.url,
              sourceUrl: source.url,
              observedAt: result.observedAt,
              observationId,
              regionId: this.region.id,
              regionTerms: this.region.terms,
              baselineUrls,
              baselineTitles,
              replaceCanonicalUrl: false,
            });
            summary.outsideRegion += projection.outsideRegion;
            const worthRecords = projection.records.filter((record) =>
              isWorthReadingType(record.type),
            ).length;
            // Only sources that state something worth reading become agent work.
            if (
              source.attempts === 0 &&
              (worthRecords > 0 || isListingSource(source.url, source.depth))
            ) {
              this.task(
                source.url,
                "source-discovery",
                "Investigate additional information-producing systems",
                { observationId, contentHash, mechanism: extraction.mechanism },
              );
            }
            if (source.attempts === 0 && worthRecords > 0) {
              this.task(
                source.url,
                "relationship-discovery",
                "Review evidenced identities and relationships",
                { observationId, contentHash },
              );
            }
            for (const record of projection.records) {
              const { change, comparison } = record;
              const worth = isWorthReadingType(record.type);
              if (change === "first-observed") {
                summary.newRecords++;
                if (comparison === 0 && worth) {
                  gain++;
                }
                if (comparison === 1) {
                  summary.baselineMatches++;
                } else if (comparison === 2) {
                  summary.possibleDuplicates++;
                } else {
                  summary.comparisonUnseen++;
                }
              } else if (change === "changed") {
                summary.changedRecords++;
                if (worth) {
                  gain++;
                }
              } else {
                summary.unchangedRecords++;
              }
              summary.types[record.type] =
                (summary.types[record.type] ?? 0) + 1;
            }
            if (source.depth < (options.maxDepth ?? 4)) {
              for (const link of prioritizeLinks(extraction.links).slice(
                0,
                150,
              )) {
                if (
                  this.addSource(
                    link.url,
                    source.url,
                    link.reason,
                    source.depth + 1,
                    options.maxFrontier ?? 5000,
                  )
                ) {
                  summary.newSources++;
                }
              }
            }
            if (
              !extraction.records.length &&
              !extraction.links.length &&
              integrationWorthInvestigating(source.depth, source.reason)
            ) {
              this.task(
                source.url,
                "integration",
                "No reusable extraction path",
                { observationId, contentHash, contentType: result.contentType },
              );
            }
            if (extraction.mechanism.startsWith("recipe:")) {
              this.store.db
                .prepare(
                  "UPDATE recipes SET verified_runs=verified_runs+1 WHERE source_url=?",
                )
                .run(source.url);
            }
          } else if (status === "not-modified") {
            summary.notModified++;
          } else {
            if (status === "blocked") {
              summary.blocked++;
            } else {
              summary.failed++;
            }
            const skipped = failureRule({
              url: source.url,
              reason: error ?? status,
              httpStatus: result.httpStatus,
              depth: source.depth,
              observations: source.observations,
            });
            if (!skipped) {
              this.task(source.url, "failure-investigation", error ?? status, {
                observationId,
                httpStatus: result.httpStatus,
              });
            }
          }
          const failure = status === "blocked" || status === "failed";
          const delay = isRateLimited(result.httpStatus)
            ? RATE_LIMIT_PARK_MS
            : failure
              ? Math.min(
                  7 * 86400000,
                  3600000 * 2 ** Math.min(source.failures, 7),
                )
              : source.attempts >= 2 && source.gain + gain === 0
                ? 24 * 3600000
                : (options.refreshMs ?? 6 * 3600000);
          this.store.db
            .prepare(
              `UPDATE sources SET mechanism=coalesce(?,mechanism),status=?,next_due=?,attempts=attempts+1,
            failures=?,observations=observations+?,gain=gain+?,cost_ms=cost_ms+?,etag=coalesce(?,etag),modified=coalesce(?,modified),last_error=? WHERE url=?`,
            )
            .run(
              extraction?.mechanism ?? null,
              status,
              clock() + delay,
              failure ? source.failures + 1 : 0,
              extraction ? 1 : 0,
              gain,
              result.durationMs,
              result.etag ?? null,
              result.lastModified ?? null,
              error ?? null,
              source.url,
            );
        });
      }
      summary.endedAt = new Date(clock()).toISOString();
      summary.durationMs = clock() - started;
      this.store.db
        .prepare("UPDATE runs SET ended_at=?,summary=? WHERE id=?")
        .run(summary.endedAt, json(summary), runId);
      return summary;
    } finally {
      this.store.releaseCycleLease(runId);
    }
  }
  report(limit = 25) {
    const count = (table: string) =>
      Number(
        this.store.db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.[
          "n"
        ],
      );
    return {
      region: this.region,
      baseline: (() => {
        const baseline = this.getBaseline();
        return baseline
          ? {
              observedAt: baseline.observedAt,
              complete: baseline.complete,
              counts: baseline.counts,
              uniqueUrls: baseline.urls.length,
              entityLabels: baseline.entityNames.length,
              limitations: baseline.limitations,
            }
          : null;
      })(),
      counts: {
        sources: count("sources"),
        observations: count("observations"),
        records: count("records"),
        entities: count("entities"),
        relationships: count("edges"),
        tasks: count("tasks"),
        recipes: count("recipes"),
      },
      comparisonClasses: this.store.db
        .prepare(
          "SELECT baseline_match AS comparison,count(*) AS records,count(DISTINCT canonical_url) AS canonicalUrls FROM records GROUP BY baseline_match",
        )
        .all(),
      comparisonLegend: {
        0: "No URL or title match in current jobs/upcoming-events baseline; not proof of novelty or actionability",
        1: "Exact canonical URL occurs in baseline",
        2: "Title matches baseline; possible duplicate requiring resolution",
      },
      operatorValidationCost: this.store.db
        .prepare(
          "SELECT coalesce(sum(json_extract(result,'$.result.validationRequests')),0) AS requests,coalesce(sum(json_extract(result,'$.result.validationBytes')),0) AS bytes,coalesce(sum(json_extract(result,'$.result.validationDurationMs')),0) AS durationMs FROM tasks WHERE result IS NOT NULL",
        )
        .get(),
      novelty: this.store.db
        .prepare(
          "SELECT count(DISTINCT canonical_url) AS uniqueCanonicalUrls,count(DISTINCT CASE WHEN baseline_match=0 THEN canonical_url END) AS canonicalUrlsAbsentFromBaseline FROM records",
        )
        .get(),
      evidenceNote:
        "Records include metadata and entity projections; unique URLs are comparison units, not independently verified opportunities. Relationship verified means source assertion observed. No downstream outcomes or buyer value have been measured.",
      types: this.store.db
        .prepare(
          "SELECT type,count(*) AS records FROM records GROUP BY type ORDER BY records DESC",
        )
        .all(),
      mechanisms: this.store.db
        .prepare(
          "SELECT mechanism,count(*) AS sources,sum(observations) AS successfulObservations,sum(gain) AS informationGain,sum(cost_ms) AS acquisitionMs FROM sources GROUP BY mechanism",
        )
        .all(),
      runs: this.store.db
        .prepare("SELECT * FROM runs ORDER BY started_at DESC LIMIT 10")
        .all()
        .map((row) => ({
          ...row,
          summary: row["summary"]
            ? z.json().parse(JSON.parse(String(row["summary"])))
            : null,
        })),
      examples: this.store.db
        .prepare(
          "SELECT id,type,title,canonical_url,source_url,locality,first_seen,last_seen,baseline_match FROM records ORDER BY first_seen DESC LIMIT ?",
        )
        .all(limit),
      failures: this.store.db
        .prepare(
          "SELECT url,status,attempts,last_error,next_due FROM sources WHERE status IN ('failed','blocked') LIMIT ?",
        )
        .all(limit),
      nextTasks: this.store.db
        .prepare(
          "SELECT * FROM tasks WHERE status='pending' ORDER BY CASE role WHEN 'failure-investigation' THEN 0 WHEN 'integration' THEN 1 ELSE 2 END,created_at LIMIT ?",
        )
        .all(limit),
    };
  }
}
