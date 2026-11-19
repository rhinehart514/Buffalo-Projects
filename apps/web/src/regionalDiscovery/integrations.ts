import { createHash } from "node:crypto";

import ICAL from "ical.js";
import { JSDOM } from "jsdom";
import { z } from "zod";

import { isWorthReadingDatasetCategory, OUT_DATASETS } from "./worthReading";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonObject
  | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}
const jsonObjectSchema = z.record(z.string(), z.json());
const isText = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number => typeof value === "number";
const isContainer = (value: unknown): value is object =>
  value !== null && typeof value === "object";

export interface SourceDocument {
  url: string;
  body: string;
  contentType: string;
  observedAt: string;
}
export interface ExtractedRecord {
  externalId: string;
  type: string;
  url: string;
  title: string;
  data: JsonObject;
  entityHints?: Array<{
    name?: string;
    url?: string;
    identifier?: string;
    address?: string;
  }>;
  localityText?: string;
}
export interface DiscoveredLink {
  url: string;
  reason: string;
  mechanism?: string;
}
export interface Extraction {
  mechanism: string;
  records: ExtractedRecord[];
  links: DiscoveredLink[];
  /** Document traversal only. This is never proof of a complete upstream inventory. */
  complete: boolean;
}

const MAX_RECORDS = 500;
const MAX_LINKS = 500;
const MAX_TEXT = 16_000;
const MAX_DOCUMENT = 4_000_000;
const MAX_DEPTH = 10;
const TRACKING = /^(utm_.+|gclid|fbclid)$/i;
const object = (v: unknown): v is JsonObject =>
  !!v && typeof v === "object" && !Array.isArray(v);
const short = (v: JsonValue | undefined, max = MAX_TEXT): string =>
  isText(v) ? v.slice(0, max) : "";
const hash = (v: string): string =>
  createHash("sha256").update(v).digest("hex").slice(0, 24);

/** HTTP identities only; actual fetch policy (DNS, redirects, robots, access) belongs to acquisition. */
export function documentUrl(
  value: JsonValue | undefined,
  base: string,
): string | undefined {
  if (!isText(value) || !value.trim()) {
    return undefined;
  }
  try {
    const url = new URL(value, base);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) {
      return undefined;
    }
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING.test(key)) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();
    return url.href;
  } catch {
    return undefined;
  }
}

function bounded(v: JsonValue | undefined, depth = 0): JsonValue | undefined {
  if (isText(v)) {
    return v.slice(0, MAX_TEXT);
  }
  if (depth >= MAX_DEPTH) {
    return "[depth limit]";
  }
  if (Array.isArray(v)) {
    return v.slice(0, 100).map((x) => bounded(x, depth + 1) ?? null);
  }
  if (object(v)) {
    return Object.fromEntries(
      Object.entries(v)
        .slice(0, 100)
        .map(([k, x]) => [k, bounded(x, depth + 1)]),
    );
  }
  return v;
}
function text(v: JsonValue | undefined, depth = 0): string {
  if (depth >= MAX_DEPTH) {
    return "";
  }
  if (isText(v)) {
    return v;
  }
  if (Array.isArray(v)) {
    return v
      .slice(0, 100)
      .map((value) => text(value, depth + 1))
      .filter(Boolean)
      .join("; ");
  }
  if (object(v)) {
    return Object.entries(v)
      .slice(0, 100)
      .filter(([k]) => !k.startsWith("@"))
      .map(([, x]) => text(x, depth + 1))
      .filter(Boolean)
      .join("; ");
  }
  return isNumber(v) ? String(v) : "";
}
/** Record-local prose is evidence of a place mention, not proof of an entity address. */
function prose(...values: (JsonValue | undefined)[]): string | undefined {
  const content = values
    .map((value) => text(value))
    .filter(Boolean)
    .join("; ")
    .slice(0, MAX_TEXT);
  if (!content) {
    return undefined;
  }
  if (!/<[a-z][\s\S]*>/i.test(content)) {
    return content;
  }
  const fragment = JSDOM.fragment(content);
  fragment
    .querySelectorAll("script,style,nav,footer,header,noscript")
    .forEach((element) => element.remove());
  return fragment.textContent?.replace(/\s+/g, " ").trim() || undefined;
}
function typeName(v: JsonValue | undefined): string {
  const value: JsonValue | undefined = Array.isArray(v) ? v[0] : v;
  return isText(value)
    ? value.replace(/^https?:\/\/schema.org\//, "")
    : "Record";
}
function recordFromJson(
  raw: JsonObject,
  doc: SourceDocument,
  fallbackType: string,
): ExtractedRecord {
  const resource = object(raw["resource"]) ? raw["resource"] : raw;
  const identifier =
    resource["@id"] ??
    resource[":id"] ??
    resource["id"] ??
    resource["guid"] ??
    resource["identifier"];
  const url =
    documentUrl(
      raw["permalink"] ??
        raw["link"] ??
        resource["url"] ??
        resource["link"] ??
        resource["external_url"] ??
        resource["home_page_url"],
      doc.url,
    ) ??
    documentUrl(
      isText(identifier) && /^https?:/.test(identifier)
        ? identifier
        : undefined,
      doc.url,
    ) ??
    doc.url;
  const genericTitle: JsonValue | undefined = Object.entries(resource).find(
    ([key, value]) =>
      !/^(?:@|:|id$|guid$|url$|identifier$|phone|email|password|token)/i.test(
        key,
      ) &&
      isText(value) &&
      value.trim().length >= 8 &&
      !/^(?:https?:|\d{4}-\d{2}-\d{2})/.test(value),
  )?.[1];
  const titleRaw =
    resource["name"] ??
    resource["title"] ??
    resource["headline"] ??
    resource["label"] ??
    genericTitle;
  const title = isText(titleRaw)
    ? titleRaw
    : object(titleRaw)
      ? text(titleRaw["rendered"] ?? titleRaw)
      : "";
  // Keep generic table prose rooted in this exact row. Field paths identify
  // a publisher's wording; they do not certify a place, address or opportunity.
  const geographicField =
    /city|town|county|state|region|address|locality|location|geography/i;
  const scalarEvidence = Object.entries(resource)
    .filter(([, value]) => isText(value) && value.trim().length > 0)
    .sort(
      ([a], [b]) =>
        Number(geographicField.test(b)) - Number(geographicField.test(a)),
    )
    .slice(0, 64)
    .map(
      ([key, value]) =>
        `${object(raw["resource"]) ? "data.resource" : "data"}.${key.slice(0, 100)}: ${short(value, 160)}`,
    )
    .join("; ");
  const entities: NonNullable<ExtractedRecord["entityHints"]> = [];
  for (const key of [
    "publisher",
    "provider",
    "organizer",
    "hiringOrganization",
    "funder",
    "recipient",
    "parentOrganization",
    "memberOf",
    "location",
  ]) {
    const values = Array.isArray(resource[key])
      ? resource[key]
      : [resource[key]];
    for (const entry of values) {
      if (
        !object(entry) ||
        [entry["@type"], entry["type"]]
          .flat()
          .some((t) => isText(t) && /(?:^|\/)Person$/.test(t))
      ) {
        continue;
      }
      const hint = {
        name: short(entry["name"], 500) || undefined,
        url: documentUrl(entry["url"] ?? entry["@id"], doc.url),
        identifier: short(entry["identifier"], 500) || undefined,
        address: text(entry["address"]).slice(0, 1000) || undefined,
      };
      if (hint.name || hint.url || hint.identifier || hint.address) {
        entities.push(hint);
      }
    }
  }
  return {
    externalId:
      identifier !== undefined && (isText(identifier) || isNumber(identifier))
        ? String(identifier)
        : hash(`${url}\n${title || JSON.stringify(resource)}`),
    type: typeName(resource["@type"] ?? resource["type"] ?? fallbackType),
    url,
    title: short(title || `${fallbackType} ${text(identifier)}`.trim(), 1000),
    data: jsonObjectSchema.parse(bounded(raw)),
    entityHints: entities.length ? entities : undefined,
    localityText: prose(
      scalarEvidence,
      resource["address"],
      resource["location"],
      resource["spatialCoverage"],
      resource["spatial"],
      resource["geographicCoverage"],
      title,
      resource["description"],
      resource["summary"],
      resource["content_text"],
      resource["content_html"],
      resource["articleBody"],
      resource["abstract"],
      object(resource["content"])
        ? resource["content"]["rendered"]
        : resource["content"],
    ),
  };
}

/** Open-world acquisition mechanisms. No business-domain type allowlist is applied. */
export function extractDocument(doc: SourceDocument): Extraction {
  const result: Extraction = {
    mechanism: "unknown",
    records: [],
    links: [],
    complete: true,
  };
  if (doc.body.length > MAX_DOCUMENT) {
    result.complete = false;
    return result;
  }
  const seenLinks = new Set<string>();
  const seenRecords = new Set<string>();
  const addLink = (
    value: JsonValue | undefined,
    reason: string,
    mechanism?: string,
  ) => {
    const url = documentUrl(value, doc.url);
    if (!url || seenLinks.has(url)) {
      return;
    }
    if (result.links.length >= MAX_LINKS) {
      result.complete = false;
      return;
    }
    seenLinks.add(url);
    result.links.push({ url, reason, mechanism });
  };
  const addRecord = (record: ExtractedRecord) => {
    const key = `${record.type}:${record.externalId}`;
    if (seenRecords.has(key)) {
      return;
    }
    if (result.records.length >= MAX_RECORDS) {
      result.complete = false;
      return;
    }
    seenRecords.add(key);
    result.records.push(record);
  };
  const visitJsonLinks = (value: JsonValue | undefined, depth = 0) => {
    if (depth > MAX_DEPTH) {
      result.complete = false;
      return;
    }
    if (Array.isArray(value)) {
      for (const x of value.slice(0, 1000)) {
        visitJsonLinks(x, depth + 1);
      }
      return;
    }
    if (!object(value)) {
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      if (
        isText(child) &&
        /^(url|@id|href|feed_url|home_page_url|next_url|downloadURL|accessURL|endpointURL|permalink|link|landingPage)$/i.test(
          key,
        )
      ) {
        addLink(child, `structured ${key}`);
      }
      if (/^(next|next_url)$/i.test(key) && child) {
        result.complete = false;
      }
      if (isContainer(child)) {
        visitJsonLinks(child, depth + 1);
      }
    }
  };
  if (
    /text\/calendar/i.test(doc.contentType) ||
    /^BEGIN:VCALENDAR/m.test(doc.body)
  ) {
    result.mechanism = "ical";
    try {
      const parsed: unknown = ICAL.parse(doc.body);
      if (!Array.isArray(parsed)) {
        throw new Error("Invalid calendar");
      }
      const calendar = new ICAL.Component(parsed);
      for (const component of calendar.getAllSubcomponents()) {
        if (component.name === "vtimezone") {
          continue;
        }
        const data: JsonObject = {};
        for (const property of component.getAllProperties()) {
          const value = property.getFirstValue();
          data[property.name] =
            isContainer(value) && "toString" in value
              ? String(value)
              : z.json().parse(value);
        }
        const url = documentUrl(data["url"], doc.url) ?? doc.url;
        addRecord({
          externalId: short(data["uid"]) || hash(JSON.stringify(data)),
          type: component.name.toUpperCase(),
          url,
          title: short(data["summary"], 1000) || component.name,
          data: jsonObjectSchema.parse(bounded(data)),
          localityText: prose(
            data["location"],
            data["summary"],
            data["description"],
          ),
        });
        if (data["url"]) {
          addLink(data["url"], "calendar component URL");
        }
      }
    } catch {
      result.complete = false;
    }
    return result;
  }
  const jsonText = doc.body.trim();
  if (/json/i.test(doc.contentType) || /^(?:\[|\{)/.test(jsonText)) {
    result.mechanism = "json";
    let payload: JsonValue;
    try {
      payload = z.json().parse(JSON.parse(jsonText));
    } catch {
      result.complete = false;
      return result;
    }
    visitJsonLinks(payload);
    if (
      object(payload) &&
      isText(payload["version"]) &&
      payload["version"].includes("jsonfeed.org")
    ) {
      result.mechanism = "json-feed";
    }
    let rows: JsonValue[];
    if (Array.isArray(payload)) {
      rows = payload;
      const endpoint = new URL(doc.url);
      const limit = Number(endpoint.searchParams.get("$limit"));
      const offset = Number(endpoint.searchParams.get("$offset") ?? "0");
      if (
        Number.isSafeInteger(limit) &&
        limit > 0 &&
        Number.isSafeInteger(offset) &&
        offset >= 0 &&
        rows.length >= limit
      ) {
        result.complete = false;
        endpoint.searchParams.set("$offset", String(offset + limit));
        addLink(endpoint.href, "JSON resource next bounded page", "json");
      }
    } else if (object(payload)) {
      const collection = [
        "@graph",
        "items",
        "results",
        "data",
        "records",
        "features",
      ].find((k) => Array.isArray(payload[k]));
      const selected = collection ? payload[collection] : undefined;
      rows = Array.isArray(selected) ? selected : [payload];
      if (object(payload["links"]) && payload["links"]["next"]) {
        addLink(payload["links"]["next"], "API next page", "json");
        result.complete = false;
      }
      if (isText(payload["next"])) {
        addLink(payload["next"], "API next page", "json");
        result.complete = false;
      }
      if (
        isNumber(payload["resultSetSize"]) &&
        payload["resultSetSize"] > rows.length
      ) {
        result.complete = false;
        const endpoint = new URL(doc.url);
        const offset = Number(endpoint.searchParams.get("offset") ?? "0");
        if (
          /\/api\/catalog\/v1\/?$/.test(endpoint.pathname) &&
          Array.isArray(payload["results"]) &&
          rows.length > 0 &&
          Number.isSafeInteger(offset) &&
          offset >= 0 &&
          offset + rows.length < payload["resultSetSize"]
        ) {
          endpoint.searchParams.set("offset", String(offset + rows.length));
          addLink(endpoint.href, "Socrata catalog next page", "json");
        }
      }
    } else {
      rows = [];
    }
    for (const row of rows) {
      if (object(row)) {
        // Socrata catalogs publish both the dataset identity and owning domain.
        // These documented infrastructure URLs are candidates, subject to fetch policy.
        if (object(row["resource"]) && object(row["metadata"])) {
          const id = row["resource"]["id"];
          const domain = row["metadata"]["domain"];
          const category = object(row["classification"])
            ? row["classification"]["domain_category"]
            : undefined;
          if (
            isWorthReadingDatasetCategory(
              isText(category) ? category : undefined,
            ) &&
            isText(id) &&
            !OUT_DATASETS.has(id) &&
            /^[a-z0-9]{4}-[a-z0-9]{4}$/.test(id) &&
            isText(domain) &&
            /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain)
          ) {
            const endpoint = new URL(`https://${domain}/resource/${id}.json`);
            endpoint.searchParams.set("$limit", "100");
            const columns = row["resource"]["columns_field_name"];
            if (
              Array.isArray(columns) &&
              columns.length > 0 &&
              columns.length <= 100 &&
              columns.every(
                (field: JsonValue) =>
                  isText(field) && /^[a-z_][a-z0-9_]*$/i.test(field),
              )
            ) {
              // Socrata does not permit :id,* on all filtered views. Explicit
              // catalog-backed field names retain both stable ids and content.
              endpoint.searchParams.set(
                "$select",
                [
                  ":id",
                  ...columns.filter((field: JsonValue): field is string =>
                    isText(field),
                  ),
                ].join(","),
              );
              const recencyFields = [
                "updated_at",
                "last_updated",
                "modified",
                "processing_snapshot_date",
                "publication_date",
                "report_date",
                "year",
                "fiscal_year",
              ]
                .filter((field) => columns.includes(field))
                .slice(0, 2);
              if (recencyFields.length) {
                endpoint.searchParams.set(
                  "$order",
                  [
                    ...recencyFields.map((field) => `${field} DESC`),
                    ":id",
                  ].join(","),
                );
              }
            }
            addLink(
              endpoint.href,
              "Socrata dataset API from catalog identity",
              "socrata",
            );
            addLink(
              `https://${domain}/api/views/${id}.json`,
              "Socrata dataset metadata from catalog identity",
              "json",
            );
          }
        }
        addRecord(
          recordFromJson(
            row,
            doc,
            result.mechanism === "json-feed" ? "FeedItem" : "Record",
          ),
        );
      }
    }
    return result;
  }
  if (
    /xml|rss|atom/i.test(doc.contentType) ||
    /^\s*<\?xml|^\s*<(rss|feed|urlset|sitemapindex)\b/i.test(doc.body)
  ) {
    result.mechanism = "xml";
    let dom: JSDOM;
    try {
      dom = new JSDOM(doc.body, { contentType: "text/xml" });
    } catch {
      result.complete = false;
      return result;
    }
    try {
      const root = dom.window.document.documentElement;
      if (["urlset", "sitemapindex"].includes(root.localName)) {
        result.mechanism = "sitemap";
        for (const loc of root.getElementsByTagNameNS("*", "loc")) {
          addLink(
            loc.textContent,
            "sitemap location",
            root.localName === "sitemapindex" ? "sitemap" : undefined,
          );
        }
      } else if (["rss", "feed", "RDF"].includes(root.localName)) {
        result.mechanism = root.localName === "feed" ? "atom" : "rss";
        for (const link of root.getElementsByTagNameNS("*", "link")) {
          const rel = link.getAttribute("rel");
          if (rel === "next") {
            result.complete = false;
          }
          addLink(
            link.getAttribute("href") || link.textContent,
            `feed ${rel || "link"}`,
            rel === "next" ? result.mechanism : undefined,
          );
        }
        const entries = [
          ...root.getElementsByTagNameNS(
            "*",
            root.localName === "feed" ? "entry" : "item",
          ),
        ];
        for (const entry of entries) {
          const get = (name: string) =>
            entry["getElementsByTagNameNS"](
              "*",
              name,
            )[0]?.textContent?.trim() ?? "";
          const alternate = [
            ...entry["getElementsByTagNameNS"]("*", "link"),
          ].find(
            (l) =>
              !l.getAttribute("rel") || l.getAttribute("rel") === "alternate",
          );
          const url =
            documentUrl(
              alternate?.getAttribute("href") || get("link"),
              doc.url,
            ) ?? doc.url;
          const title = get("title");
          const data: JsonObject = {};
          for (const child of entry["children"]) {
            data[child.tagName] = short(child.textContent ?? "");
          }
          addRecord({
            externalId: get("guid") || get("id") || hash(`${url}\n${title}`),
            type: "FeedItem",
            url,
            title,
            data,
            localityText: prose(
              title,
              get("description"),
              get("summary"),
              get("content"),
              get("encoded"),
            ),
          });
          addLink(url, "feed entry");
        }
      } else {
        for (const element of root.getElementsByTagNameNS("*", "*")) {
          const value =
            element.getAttribute("rdf:resource") ??
            element.getAttribute("href");
          if (value) {
            addLink(value, `XML ${element.localName}`);
          }
        }
      }
    } finally {
      dom.window.close();
    }
    return result;
  }
  result.mechanism = "html";
  result.complete = false;
  const dom = new JSDOM(doc.body, { url: doc.url });
  try {
    const document = dom.window.document;
    for (const script of document.querySelectorAll(
      'script[type="application/ld+json"]',
    )) {
      try {
        const payload: JsonValue = z
          .json()
          .parse(JSON.parse(script.textContent ?? ""));
        visitJsonLinks(payload);
        const walk = (value: JsonValue | undefined, depth = 0) => {
          if (depth > MAX_DEPTH) {
            return;
          }
          if (Array.isArray(value)) {
            for (const child of value) {
              walk(child, depth + 1);
            }
            return;
          }
          if (!object(value)) {
            return;
          }
          if (value["@type"]) {
            addRecord(recordFromJson(value, doc, "Record"));
          }
          for (const child of Object.values(value)) {
            if (isContainer(child)) {
              walk(child, depth + 1);
            }
          }
        };
        walk(payload);
      } catch {
        /* Malformed publisher markup is not a fact. Other mechanisms remain usable. */
      }
    }
    for (const link of document.querySelectorAll("link[href]")) {
      const rel = link.getAttribute("rel") ?? "";
      const type = link.getAttribute("type") ?? "";
      if (/alternate|https:\/\/api.w.org\//i.test(rel)) {
        addLink(
          link.getAttribute("href"),
          `HTML ${rel}`,
          /rss|atom/i.test(type)
            ? "rss"
            : /json/i.test(type)
              ? "json"
              : undefined,
        );
      }
    }
    for (const a of document.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href");
      if (href?.startsWith("#")) {
        continue;
      }
      addLink(href, `linked page: ${short(a.textContent?.trim(), 160)}`);
    }
    document
      .querySelectorAll("script,style,nav,footer,header,noscript")
      .forEach((e) => e.remove());
    const title =
      document.querySelector("title")?.textContent?.trim() ??
      document.querySelector("h1")?.textContent?.trim() ??
      "";
    const body =
      (document.querySelector("main,article") ?? document.body)?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "";
    if (title && body.length >= 80) {
      addRecord({
        externalId: doc.url,
        type: "WebPage",
        url: doc.url,
        title: short(title, 1000),
        localityText: prose(title, body),
        data: {
          text: short(body),
          description:
            document
              .querySelector('meta[name="description"]')
              ?.getAttribute("content") ?? undefined,
        },
      });
    }
  } finally {
    dom.window.close();
  }
  return result;
}

export const EXTRACTOR_REVISION = "2026-11-04.2";
