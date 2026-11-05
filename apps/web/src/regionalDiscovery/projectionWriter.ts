import { normalizedTitle } from "./frontier";
import { resolveRecord } from "./graph";
import type { Extraction } from "./integrations";
import type { DiscoveryStore } from "./store";

interface ObservationProjectionInput {
  readonly records: Extraction["records"];
  readonly responseUrl: string;
  readonly sourceUrl: string;
  readonly observedAt: string;
  readonly observationId: string;
  readonly regionId: string;
  readonly regionTerms: readonly string[];
  readonly baselineUrls: ReadonlySet<string>;
  readonly baselineTitles: ReadonlySet<string>;
  readonly replaceCanonicalUrl: boolean;
}

export function projectObservation(
  store: DiscoveryStore,
  input: ObservationProjectionInput,
) {
  const projected: {
    type: string;
    change: "unchanged" | "changed" | "corroborating" | "first-observed";
    comparison: number;
  }[] = [];
  let outsideRegion = 0;
  const observedIds = new Set<string>();
  const { observationId } = input;
  for (const record of input.records) {
    if (/(?:^|[/#:])Person$/i.test(record.type)) {
      continue;
    }
    const resolved = resolveRecord(
      record,
      input.responseUrl,
      input.regionTerms,
    );
    if (observedIds.has(resolved.id)) {
      continue;
    }
    observedIds.add(resolved.id);
    if (!resolved.inRegion) {
      outsideRegion++;
      continue;
    }
    const known = store.db
      .prepare("SELECT hash FROM records WHERE id=?")
      .get(resolved.id);
    const comparison = input.baselineUrls.has(resolved.canonicalUrl)
      ? 1
      : input.baselineTitles.has(normalizedTitle(record.title))
        ? 2
        : 0;
    const previousSourceVersion = store.db
      .prepare(
        "SELECT v.hash FROM versions v JOIN observations o ON o.id=v.observation_id WHERE v.record_id=? AND o.source_url=? ORDER BY o.observed_at DESC,o.rowid DESC LIMIT 1",
      )
      .get(resolved.id, input.sourceUrl);
    const change = previousSourceVersion
      ? previousSourceVersion["hash"] === resolved.hash
        ? "unchanged"
        : "changed"
      : known
        ? "corroborating"
        : "first-observed";
    store.db
      .prepare(
        `INSERT INTO records (id,region,source_url,canonical_url,type,title,hash,data,locality,first_seen,last_seen,baseline_match) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
                source_url=excluded.source_url,${input.replaceCanonicalUrl ? "canonical_url=excluded.canonical_url," : ""}type=excluded.type,title=excluded.title,hash=excluded.hash,data=excluded.data,locality=excluded.locality,last_seen=excluded.last_seen,baseline_match=excluded.baseline_match`,
      )
      .run(
        resolved.id,
        input.regionId,
        input.sourceUrl,
        resolved.canonicalUrl,
        record.type,
        record.title,
        resolved.hash,
        JSON.stringify(record.data),
        JSON.stringify(resolved.localityEvidence),
        input.observedAt,
        input.observedAt,
        comparison,
      );
    store.db
      .prepare(
        "INSERT OR IGNORE INTO versions (record_id,observation_id,hash,data,change_kind) VALUES(?,?,?,?,?)",
      )
      .run(
        resolved.id,
        observationId,
        resolved.hash,
        JSON.stringify(record.data),
        change,
      );
    for (const entity of resolved.entities) {
      store.db
        .prepare(
          "INSERT OR IGNORE INTO entities (id,name,url,identifier,basis) VALUES(?,?,?,?,?)",
        )
        .run(
          entity.id,
          entity.name ?? null,
          entity.url ?? null,
          entity.identifier ?? null,
          entity.basis,
        );
    }
    for (const edge of resolved.relationships) {
      store.db
        .prepare(
          "INSERT OR IGNORE INTO edges (subject,predicate,object,status,evidence_path,observation_id) VALUES(?,?,?,?,?,?)",
        )
        .run(
          edge.subject,
          edge.predicate,
          edge.object,
          edge.status,
          edge.evidencePath,
          observationId,
        );
    }
    projected.push({ type: record.type, change, comparison });
  }
  return { records: projected, outsideRegion };
}
