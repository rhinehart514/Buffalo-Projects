import { createHash } from "node:crypto";

import { z } from "zod";

import type { ExtractedRecord, JsonObject, JsonValue } from "./integrations";
const isText = (value: JsonValue | undefined): value is string =>
  typeof value === "string";
const isNumber = (value: JsonValue | undefined): value is number =>
  typeof value === "number";
const isJsonObject = (value: JsonValue | undefined): value is JsonObject =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Identity normalization only; fetch permission and address safety belong to acquisition. */
export function canonicalUrl(value: string, base?: string): string | null {
  try {
    const url = new URL(value, base);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) {
      return null;
    }
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|gclid|fbclid|msclkid)$/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();
    if (url.pathname !== "/") {
      url.pathname = url.pathname.replace(/\/+$/, "");
    }
    return url.href;
  } catch {
    return null;
  }
}

/** Sorting object keys makes semantically identical JSON stable across serializers. */
export function stableHash<T>(value: T): string {
  const seen = new WeakSet<object>();
  function ordered(item: JsonValue): JsonValue {
    if (!isJsonObject(item) && !Array.isArray(item)) {
      return item;
    }
    if (seen.has(item)) {
      throw new Error("Cannot hash cyclic evidence");
    }
    seen.add(item);
    const result = Array.isArray(item)
      ? item.map(ordered)
      : Object.fromEntries(
          Object.entries(item)
            .filter(([, val]) => val !== undefined)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, val]) => [key, ordered(val ?? null)]),
        );
    seen.delete(item);
    return result;
  }
  return createHash("sha256")
    .update(
      JSON.stringify(
        ordered(z.json().parse(JSON.parse(JSON.stringify(value) ?? "null"))),
      ) ?? "null",
    )
    .digest("hex");
}

export interface ResolvedEntity {
  id: string;
  name?: string;
  url?: string;
  identifier?: string;
  basis: "url" | "identifier" | "name-address";
}

export interface EvidencedRelationship {
  subject: string;
  predicate: string;
  object: string;
  status: "verified" | "inferred";
  evidencePath: string;
}

export interface ResolvedRecord {
  id: string;
  hash: string;
  canonicalUrl: string;
  inRegion: boolean;
  localityEvidence: string[];
  entities: ResolvedEntity[];
  relationships: EvidencedRelationship[];
}

function object(value: JsonValue | undefined): JsonObject | undefined {
  return isJsonObject(value) ? value : undefined;
}
function text(value: JsonValue | undefined): string | undefined {
  return isText(value) && value.trim() ? value.trim() : undefined;
}
function person(value: JsonObject): boolean {
  const types = value["@type"] ?? value["type"];
  return (Array.isArray(types) ? types : [types]).some(
    (type) => isText(type) && /(^|[/#:])Person$/i.test(type),
  );
}

function addressText(value: JsonValue | undefined): string | undefined {
  if (isText(value)) {
    return text(value);
  }
  const addr = object(value);
  if (!addr) {
    return undefined;
  }
  const parts = [
    "streetAddress",
    "addressLocality",
    "addressRegion",
    "postalCode",
    "addressCountry",
  ]
    .map((key) => text(addr[key]))
    .filter((part): part is string => Boolean(part));
  return parts.length ? parts.join(", ") : undefined;
}

function identifier(
  value: JsonValue | undefined,
  scope: string,
): string | undefined {
  if (isText(value) || isNumber(value)) {
    const v = String(value).trim();
    if (!v) {
      return undefined;
    }
    // Unqualified source IDs never join unrelated publishers' namespaces.
    return /^(https?:|urn:|doi:|lei:)/i.test(v)
      ? v
      : `${scope}#identifier:${v}`;
  }
  const id = object(value);
  const val = id?.["value"];
  if (!isText(val) && !isNumber(val)) {
    return undefined;
  }
  const namespace = text(id?.["propertyID"]);
  return namespace
    ? `${scope}#${namespace}:${String(val)}`
    : identifier(val, scope);
}

function makeEntity(
  value: JsonObject,
  scope: string,
): ResolvedEntity | undefined {
  if (person(value)) {
    return undefined;
  }
  const name = text(value["name"]);
  const urlValue = text(value["url"]) ?? text(value["@id"]);
  const url = urlValue
    ? (canonicalUrl(urlValue, scope) ?? undefined)
    : undefined;
  const idValue = identifier(value["identifier"], scope);
  const address = addressText(value["address"]);
  if (url) {
    return {
      id: `entity:${stableHash(url)}`,
      name,
      url,
      identifier: idValue,
      basis: "url",
    };
  }
  if (idValue) {
    return {
      id: `entity:${stableHash(idValue)}`,
      name,
      identifier: idValue,
      basis: "identifier",
    };
  }
  if (name && address) {
    const normalized = `${name.trim().toLowerCase()}|${address.trim().toLowerCase()}`;
    return {
      id: `entity:${stableHash(normalized)}`,
      name,
      basis: "name-address",
    };
  }
  return undefined;
}

/**
 * Resolves exact evidence only. The graph is a sourced assertion graph, not an
 * independent certification of a publisher's assertions. Name similarity and
 * parent-source geography never create an entity match or a locality claim.
 */

// An engine passes the same terms array for every record it resolves.
const regionPatternCache = new WeakMap<readonly string[], readonly RegExp[]>();
function regionPatternsFor(regionTerms: readonly string[]): readonly RegExp[] {
  const cached = regionPatternCache.get(regionTerms);
  if (cached) {
    return cached;
  }
  const patterns = regionTerms
    .filter((term) => term.trim())
    .map(
      (term) =>
        new RegExp(
          `(?:^|[^\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}\\p{N}])`,
          "iu",
        ),
    );
  regionPatternCache.set(regionTerms, patterns);
  return patterns;
}

export function resolveRecord(
  record: ExtractedRecord,
  sourceUrl: string,
  regionTerms: readonly string[],
): ResolvedRecord {
  const source = canonicalUrl(sourceUrl) ?? sourceUrl;
  const url = canonicalUrl(record.url, source) ?? source;
  // Socrata's :id is dataset-scoped, unlike a row offset or content hash.
  // Only use it when the extractor retained the actual system field. Filters,
  // projections and pagination cannot create a second identity for that row.
  let socrataResource: string | undefined;
  try {
    const endpoint = new URL(source);
    const rowId = record.data[":id"];
    if (
      /^\/resource\/[a-z0-9]{4}-[a-z0-9]{4}\.json$/i.test(endpoint.pathname) &&
      (isText(rowId) || isNumber(rowId)) &&
      String(rowId).trim() &&
      String(rowId) === record.externalId
    ) {
      socrataResource = `${endpoint.origin}${endpoint.pathname}`;
    }
  } catch {
    // Invalid source strings retain the conservative generic identity below.
  }
  // An explicit URL ID also identifies the same document when it is later
  // acquired directly rather than through a feed. Named fragment identities
  // remain distinct (e.g. a page's #organization is not the article itself).
  let explicitUrlIdentity: string | undefined;
  if (/^https?:\/\//i.test(record.externalId)) {
    try {
      const external = new URL(record.externalId);
      if (canonicalUrl(external.href) === url) {
        explicitUrlIdentity = `${url}${external.hash}`;
      }
    } catch {
      // Malformed identifiers retain the generic source-scoped identity.
    }
  }
  // A feed/API can use one document URL for many records. Keep each source ID.
  const identity = socrataResource
    ? `${socrataResource}#row:${record.externalId}`
    : (explicitUrlIdentity ??
      (url === source ? `${url}#record:${record.externalId}` : url));
  const id = `record:${stableHash(identity)}`;
  const hash = stableHash({
    type: record.type,
    title: record.title,
    // Retrieval query changes alone are not changes to a source row.
    url: socrataResource && url === source ? socrataResource : url,
    data: record.data,
  });
  const entities = new Map<string, ResolvedEntity>();
  const relationships: EvidencedRelationship[] = [];
  const localityEvidence = new Set<string>();
  const regionPatterns = regionPatternsFor(regionTerms);
  function locality(value: string | undefined, path: string) {
    if (!value) {
      return;
    }
    const text = value.replace(/data\.[\w.[\]-]+:\s*/g, "");
    if (regionPatterns.some((pattern) => pattern.test(text))) {
      localityEvidence.add(`${path}: ${value.slice(0, 1500)}`);
    }
  }
  locality(record.localityText, "localityText");
  const geographyConflicts = new Set<string>();
  // This compatibility API accepts terms only. Apply the NY/US disambiguation
  // only when callers explicitly identify WNY; other geographies keep their
  // own term matching and can adopt a richer geography contract independently.
  const isWny = regionTerms.some((term) =>
    /^(?:Western New York|WNY)$/i.test(term.trim()),
  );
  const usStates = new Set(
    "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AS GU MP PR VI|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|District of Columbia"
      .split(/[|]/)
      .flatMap((part, index) => (index === 0 ? part.split(" ") : [part]))
      .map((value) => value.toLowerCase()),
  );
  function geography(
    value: JsonValue | undefined,
    path: string,
    depth = 0,
  ): void {
    if (!isWny || depth > 6) {
      return;
    }
    if (Array.isArray(value)) {
      value
        .slice(0, 100)
        .forEach((item, index) =>
          geography(item, `${path}[${index}]`, depth + 1),
        );
      return;
    }
    const item = object(value);
    if (!item) {
      return;
    }
    for (const [key, val] of Object.entries(item)) {
      const normalized = key.replace(/[ _-]/g, "").toLowerCase();
      const nested = object(val);
      const explicit =
        text(val) ??
        (nested
          ? (text(nested["name"]) ?? text(nested["identifier"]))
          : undefined);
      if (explicit) {
        const actual = explicit.trim().toLowerCase();
        const country = /country$/.test(normalized);
        const explicitRegion = /(?:addressregion|stateprovince|province)$/.test(
          normalized,
        );
        const knownState = /state$/.test(normalized) && usStates.has(actual);
        if (
          (country &&
            !/^(?:us|usa|u\.s\.?|united states(?: of america)?)$/.test(
              actual,
            )) ||
          ((explicitRegion || knownState) &&
            !/^(?:ny|new york|western new york|wny)$/.test(actual))
        ) {
          geographyConflicts.add(
            `conflict:${path}.${key}: ${explicit.slice(0, 200)}`,
          );
        }
      }
      // Publisher/organizer locations are deliberately not the activity's location.
      if (
        /^(?:address|location|joblocation|spatialcoverage|geography)$/.test(
          normalized,
        )
      ) {
        geography(val, `${path}.${key}`, depth + 1);
      }
    }
  }
  geography(record.data, "data");

  function add(
    value: JsonObject,
    path: string,
    predicate: string,
    subject: string,
  ): string {
    const entity = makeEntity(value, source);
    if (!entity) {
      return subject;
    }
    entities.set(entity.id, entity);
    if (entity.id !== subject) {
      relationships.push({
        subject,
        predicate,
        object: entity.id,
        status: "verified",
        evidencePath: path,
      });
    }
    return entity.id;
  }
  // Do not derive locality from an organizer/publisher address. The observed
  // activity's own location must support it. Deep location objects are allowed.
  function location(
    value: JsonValue | undefined,
    path: string,
    depth = 0,
  ): void {
    if (depth > 5) {
      return;
    }
    if (isText(value)) {
      locality(value, path);
      return;
    }
    if (Array.isArray(value)) {
      value
        .slice(0, 100)
        .forEach((v, i) => location(v, `${path}[${i}]`, depth + 1));
      return;
    }
    const item = object(value);
    if (!item) {
      return;
    }
    locality(addressText(item), path);
    for (const key of [
      "address",
      "location",
      "name",
      "addressLocality",
      "city",
      "town",
      "county",
      "region",
    ]) {
      if (item[key] !== undefined) {
        location(item[key], `${path}.${key}`, depth + 1);
      }
    }
  }
  for (const key of [
    "address",
    "location",
    "jobLocation",
    "spatialCoverage",
    "geography",
    "city",
    "town",
    "county",
  ]) {
    location(record.data[key], `data.${key}`);
  }
  let visited = 0;
  const ignored = new Set([
    "image",
    "logo",
    "thumbnail",
    "thumbnailUrl",
    "potentialAction",
    "@context",
  ]);
  function walk(
    value: JsonValue | undefined,
    path: string,
    predicate: string,
    subject: string,
    depth: number,
  ): void {
    if (++visited > 2000 || depth > 6) {
      return;
    }
    if (Array.isArray(value)) {
      value
        .slice(0, 100)
        .forEach((v, i) =>
          walk(v, `${path}[${i}]`, predicate, subject, depth + 1),
        );
      return;
    }
    const item = object(value);
    if (!item || person(item)) {
      return;
    }
    const current = add(item, path, predicate, subject);
    for (const [key, val] of Object.entries(item)) {
      if (ignored.has(key)) {
        continue;
      }
      const childPredicate =
        current === subject && predicate !== "describes"
          ? `${predicate}.${key}`
          : key;
      walk(val, `${path}.${key}`, childPredicate, current, depth + 1);
    }
  }
  walk(record.data, "data", "describes", id, 0);
  record.entityHints?.slice(0, 100).forEach((hint, i) => {
    add({ ...hint }, `entityHints[${i}]`, "references", id);
  });
  return {
    id,
    hash,
    canonicalUrl: url,
    inRegion: localityEvidence.size > 0 && geographyConflicts.size === 0,
    localityEvidence: [...localityEvidence, ...geographyConflicts],
    entities: [...entities.values()],
    relationships,
  };
}
