import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { gunzipSync } from "node:zlib";

import { z } from "zod";

import type { RegionalDiscoveryEngine } from "./engine";
import { prioritizeLinks, normalizedTitle } from "./frontier";
import { canonicalUrl, resolveRecord, stableHash } from "./graph";
import { extractDocument, type SourceDocument } from "./integrations";
import { applyRecipe, recipeSchema } from "./recipes";

export interface ReindexSummary {
  observations: number;
  records: number;
  versions: number;
  entities: number;
  edges: number;
  newSources: number;
}

/** Content headers were not retained by the first observation schema. */
function inferredContentType(body: string, mechanism: string): string {
  if (/^\s*[[{]/.test(body)) {
    return "application/json";
  }
  if (/^\s*BEGIN:VCALENDAR/i.test(body)) {
    return "text/calendar";
  }
  if (
    /rss|atom|xml|sitemap/i.test(mechanism) ||
    /^\s*(?:<\?xml|<rss\b|<feed\b|<urlset\b|<sitemapindex\b)/i.test(body)
  ) {
    return "application/xml";
  }
  return "text/html";
}

/**
 * Rebuilds derived projections from retained observations without fetching the
 * web or rewriting acquisition, task, recipe, or run history. Previously unseen source links from current extraction
 * are added with their retained parent observation lineage. Every
 * deletion and replacement commits together, including on a missing/corrupt
 * evidence blob. Replayed differences are source-local, never feed-vs-page
 * representation differences or evidence of upstream removals.
 */
export function rebuildProjections(
  engine: RegionalDiscoveryEngine,
): ReindexSummary {
  const { store } = engine;
  return store.transaction(() => {
    const lease = store.db
      .prepare("SELECT value FROM metadata WHERE key='cycle-lease'")
      .get();
    if (lease) {
      const leaseResult = z
        .object({ until: z.number().finite() })
        .safeParse(JSON.parse(String(lease["value"])));
      if (!leaseResult.success) {
        throw new Error("Cannot reindex with an invalid discovery cycle lease");
      }
      const parsed = leaseResult.data;
      if (parsed.until > Date.now()) {
        throw new Error("Cannot reindex while a discovery cycle is running");
      }
    }
    const hasContext = Boolean(
      store.db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name='observation_context'",
        )
        .get(),
    );
    const observations = store.db
      .prepare(
        `SELECT o.*,s.depth AS source_depth${hasContext ? ",c.response_url,c.content_type" : ""} FROM observations o
      JOIN sources s ON s.url=o.source_url ${hasContext ? "LEFT JOIN observation_context c ON c.observation_id=o.id" : ""}
      WHERE o.status='ok' AND s.region=? ORDER BY o.observed_at ASC,o.rowid ASC`,
      )
      .all(engine.region.id);
    let inferredContexts = 0;
    let newSources = 0;
    const baselineUrls = new Set(
      (engine.getBaseline()?.urls ?? []).flatMap((value) => {
        const url = canonicalUrl(value);
        return url ? [url] : [];
      }),
    );
    store.db.exec(
      "DELETE FROM edges; DELETE FROM entities; DELETE FROM versions; DELETE FROM records;",
    );
    for (const observation of observations) {
      const observationId = String(observation["id"]);
      const sourceUrl = String(observation["source_url"]);
      const observedAt = String(observation["observed_at"]);
      const blob = z.string().min(1).safeParse(observation["blob_path"]);
      if (!blob.success) {
        throw new Error(
          `Observation ${observationId} has no retained evidence blob`,
        );
      }
      const root = resolve(engine.artifactDir);
      const path = resolve(blob.data);
      if (!path.startsWith(`${root}${sep}`)) {
        throw new Error(
          `Observation ${observationId} evidence blob is outside the artifact directory`,
        );
      }
      let body: string;
      try {
        body = gunzipSync(readFileSync(path), {
          maxOutputLength: 32 * 1024 * 1024,
        }).toString("utf8");
      } catch (error) {
        throw new Error(
          `Cannot replay observation ${observationId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      if (stableHash(body) !== observation["content_hash"]) {
        throw new Error(
          `Observation ${observationId} evidence hash does not match`,
        );
      }
      const mechanism = String(observation["mechanism"] ?? "");
      const response = z.string().safeParse(observation["response_url"]);
      const content = z.string().safeParse(observation["content_type"]);
      const responseUrl = response.success ? response.data : sourceUrl;
      const contentType = content.success
        ? content.data
        : inferredContentType(body, mechanism);
      if (!response.success || !content.success) {
        inferredContexts++;
      }
      const doc: SourceDocument = {
        url: responseUrl,
        body,
        contentType,
        observedAt,
      };
      // Malformed retained structured evidence must not silently empty an index.
      if (doc.contentType === "application/json") {
        JSON.parse(body);
      }
      const recipeMatch = /^recipe:(.+):v(\d+)$/.exec(mechanism);
      const recipe = recipeMatch
        ? store.db
            .prepare(
              "SELECT definition FROM recipes WHERE id=? AND version=? AND source_url=?",
            )
            .get(recipeMatch[1] ?? "", Number(recipeMatch[2]), sourceUrl)
        : undefined;
      if (recipeMatch && !recipe) {
        throw new Error(
          `Observation ${observationId} requires a missing recipe ${mechanism}`,
        );
      }
      const extraction = recipe
        ? applyRecipe(
            doc,
            recipeSchema.parse(JSON.parse(String(recipe["definition"]))),
          )
        : extractDocument(doc);
      const depth = Number(observation["source_depth"]);
      if (Number.isSafeInteger(depth) && depth < 8) {
        for (const link of prioritizeLinks(extraction.links).slice(0, 150)) {
          if (
            engine.addSource(link.url, sourceUrl, link.reason, depth + 1, 5000)
          ) {
            newSources++;
          }
        }
      }
      const observedIds = new Set<string>();
      for (const record of extraction.records) {
        if (/(?:^|[/#:])Person$/i.test(record.type)) {
          continue;
        }
        const graph = resolveRecord(record, doc.url, engine.region.terms);
        if (!graph.inRegion || observedIds.has(graph.id)) {
          continue;
        }
        observedIds.add(graph.id);
        const known = store.db
          .prepare("SELECT id FROM records WHERE id=?")
          .get(graph.id);
        const previousSource = store.db
          .prepare(
            `SELECT v.hash FROM versions v
          JOIN observations o ON o.id=v.observation_id
          WHERE v.record_id=? AND o.source_url=? ORDER BY o.observed_at DESC,o.rowid DESC LIMIT 1`,
          )
          .get(graph.id, sourceUrl);
        const change = previousSource
          ? previousSource["hash"] === graph.hash
            ? "unchanged"
            : "changed"
          : known
            ? "corroborating"
            : "first-observed";
        const baselineMatch = baselineUrls.has(
          canonicalUrl(graph.canonicalUrl) ?? graph.canonicalUrl,
        );
        store.db
          .prepare(
            `INSERT INTO records VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
          source_url=excluded.source_url,canonical_url=excluded.canonical_url,type=excluded.type,title=excluded.title,
          hash=excluded.hash,data=excluded.data,locality=excluded.locality,last_seen=excluded.last_seen,baseline_match=excluded.baseline_match`,
          )
          .run(
            graph.id,
            engine.region.id,
            sourceUrl,
            graph.canonicalUrl,
            record.type,
            record.title,
            graph.hash,
            JSON.stringify(record.data),
            JSON.stringify(graph.localityEvidence),
            observedAt,
            observedAt,
            baselineMatch
              ? 1
              : (engine.getBaseline()?.recordTitles ?? []).includes(
                    normalizedTitle(record.title),
                  )
                ? 2
                : 0,
          );
        store.db
          .prepare("INSERT INTO versions VALUES(?,?,?,?,?)")
          .run(
            graph.id,
            observationId,
            graph.hash,
            JSON.stringify(record.data),
            change,
          );
        for (const entity of graph.entities) {
          store.db
            .prepare("INSERT OR IGNORE INTO entities VALUES(?,?,?,?,?)")
            .run(
              entity.id,
              entity.name ?? null,
              entity.url ?? null,
              entity.identifier ?? null,
              entity.basis,
            );
        }
        for (const edge of graph.relationships) {
          store.db
            .prepare("INSERT OR IGNORE INTO edges VALUES(?,?,?,?,?,?)")
            .run(
              edge.subject,
              edge.predicate,
              edge.object,
              edge.status,
              edge.evidencePath,
              observationId,
            );
        }
      }
    }
    const count = (table: string) =>
      Number(
        store.db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.["n"],
      );
    const summary: ReindexSummary = {
      observations: observations.length,
      records: count("records"),
      versions: count("versions"),
      entities: count("entities"),
      edges: count("edges"),
      newSources,
    };
    store.db
      .prepare("INSERT OR REPLACE INTO metadata VALUES('projection-reindex',?)")
      .run(
        JSON.stringify({
          version: "2026-11-04.graph.3",
          rebuiltAt: new Date().toISOString(),
          ...summary,
          inferredContexts,
          limitations:
            "Original observation schema omits response URL and content-type; replay uses source URL and body/recorded-mechanism content detection. Redirect-derived identities can differ. Run summaries and source gain retain their original measured history and are not recomputed.",
        }),
      );
    return summary;
  });
}
