import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { gunzipSync } from "node:zlib";

import { z } from "zod";

import type { RegionalDiscoveryEngine } from "./engine";
import { prioritizeLinks } from "./frontier";
import { canonicalUrl, stableHash } from "./graph";
import { extractDocument, type SourceDocument } from "./integrations";
import { projectObservation } from "./projectionWriter";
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
    const lease = store.cycleLease();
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
        ? store.retainedRecipe(
            recipeMatch[1] ?? "",
            Number(recipeMatch[2]),
            sourceUrl,
          )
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
      projectObservation(store, {
        records: extraction.records,
        responseUrl: doc.url,
        sourceUrl,
        observedAt,
        observationId,
        regionId: engine.region.id,
        regionTerms: engine.region.terms,
        baselineUrls,
        baselineTitles: new Set(engine.getBaseline()?.recordTitles ?? []),
        replaceCanonicalUrl: true,
      });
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
