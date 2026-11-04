import { z } from "zod";

/** Read-only production comparison. Completeness applies to the public jobs/events
 * inventories at the observed versions, never to all regional information. */
export interface ProductionBaseline {
  observedAt: string;
  urls: string[];
  entityNames: string[];
  /** Normalized source titles are possible-duplicate hints, never identity proof. */
  recordTitles?: string[];
  complete: boolean;
  counts: Record<string, number> & {
    jobs: number;
    events: number;
    requests: number;
    responseBytes: number;
  };
  limitations: string[];
}

type JsonValue = z.infer<ReturnType<typeof z.json>>;
const rowSchema = z.record(z.string(), z.json());
type Row = z.infer<typeof rowSchema>;
const asRow = (value: JsonValue | undefined): Row => {
  const parsed = rowSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
};
const stringValue = (value: JsonValue | undefined): string | undefined => {
  const parsed = z.string().safeParse(value);
  return parsed.success ? parsed.data : undefined;
};
const numberValue = (value: JsonValue | undefined): number | undefined => {
  const parsed = z.number().safeParse(value);
  return parsed.success ? parsed.data : undefined;
};
function canonicalUrl(value: JsonValue | undefined): string | null {
  const text = stringValue(value);
  if (text === undefined) {
    return null;
  }
  try {
    const url = new URL(text);
    if (!/^https?:$/.test(url.protocol)) {
      return null;
    }
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|gclid|fbclid)$/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();
    return url.href;
  } catch {
    return null;
  }
}

export async function loadProductionBaseline(
  baseUrl = "https://buffaloprojects.com",
): Promise<ProductionBaseline> {
  const origin = new URL(baseUrl);
  if (
    !/^https?:$/.test(origin.protocol) ||
    origin.username ||
    origin.password
  ) {
    throw new Error(
      "Baseline requires an HTTP(S) base URL without credentials",
    );
  }
  const result: ProductionBaseline = {
    observedAt: new Date().toISOString(),
    urls: [],
    entityNames: [],
    complete: false,
    counts: { jobs: 0, events: 0, requests: 0, responseBytes: 0 },
    limitations: [],
  };
  const urls = new Set<string>();
  const entities = new Set<string>();
  const titles = new Set<string>();
  const addUrl = (value: JsonValue | undefined) => {
    const url = canonicalUrl(value);
    if (url) {
      urls.add(url);
    }
  };
  const addName = (value: JsonValue | undefined) => {
    const name = stringValue(value);
    if (name?.trim()) {
      entities.add(name.trim());
    }
  };
  const collect = (row: Row) => {
    for (const field of ["title", "name", "summary"]) {
      const title = stringValue(row[field]);
      if (title?.trim()) {
        titles.add(title.trim().toLowerCase().replace(/\s+/g, " "));
      }
    }
    for (const field of ["url", "applicationUrl", "sourceUrl", "website"]) {
      addUrl(row[field]);
    }
    for (const key of ["source", "organization"]) {
      const nested = asRow(row[key]);
      for (const field of [
        "sourceUrl",
        "canonicalUrl",
        "careersUrl",
        "url",
        "website",
      ]) {
        addUrl(nested[field]);
      }
      for (const field of ["organization", "ownerName", "name"]) {
        addName(nested[field]);
      }
    }
    addName(row["employer"]);
    addName(row["host"]);
  };
  const request = async <T>(path: string, body?: T): Promise<Row> => {
    result.counts.requests += 1;
    const init: RequestInit = {
      signal: AbortSignal.timeout(20_000),
      redirect: "error",
    };
    if (body !== undefined) {
      init.method = "POST";
      init.headers = {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      };
      init.body = JSON.stringify(body);
    }
    const response = await fetch(new URL(path, origin), init);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    // Bounded pages plus a byte ceiling keep a misconfigured endpoint from
    // consuming arbitrary memory. Content-Length is not trusted.
    if (!response.body) {
      throw new Error("Empty baseline response");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let bytes = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) {
          break;
        }
        bytes += chunk.value.byteLength;
        result.counts.responseBytes += chunk.value.byteLength;
        if (bytes > 8_000_000) {
          throw new Error("Baseline response exceeds 8 MB");
        }
        text += decoder.decode(chunk.value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    return rowSchema.parse(JSON.parse(text));
  };

  let jobsComplete = false;
  try {
    let cursor: string | null = null;
    let expectedTotal: number | undefined;
    let snapshot: string | undefined;
    const seen = new Set<string>();
    const cursors = new Set<string>();
    for (let page = 0; page < 100; page += 1) {
      const params = new URLSearchParams({ limit: "50" });
      if (cursor) {
        params.set("cursor", cursor);
      }
      const body = await request(`/api/jobs?${params}`);
      if (!Array.isArray(body["jobs"])) {
        throw new Error("Invalid jobs inventory");
      }
      const pagination = asRow(body["pagination"]);
      const coverage = asRow(body["coverage"]);
      const currentSnapshot = stringValue(coverage["snapshotGeneratedAt"]);
      const total = numberValue(pagination["totalMatching"]);
      if (total === undefined || !Number.isSafeInteger(total) || total < 0) {
        throw new Error("Jobs total is unavailable");
      }
      if (expectedTotal !== undefined && expectedTotal !== total) {
        throw new Error("Jobs total changed while paging");
      }
      if (currentSnapshot === undefined) {
        throw new Error("Jobs snapshot version unavailable");
      }
      if (snapshot !== undefined && snapshot !== currentSnapshot) {
        throw new Error("Jobs snapshot changed while paging");
      }
      snapshot = currentSnapshot;
      expectedTotal = total;
      result.counts["jobsTotalMatching"] = total;
      for (const value of body["jobs"]) {
        const row = asRow(value);
        const id = stringValue(row["id"]);
        if (!id || seen.has(id)) {
          throw new Error("Jobs repeated or missing identity");
        }
        seen.add(id);
        collect(row);
        result.counts.jobs += 1;
      }
      if (
        pagination["nextCursor"] === null &&
        pagination["hasMore"] === false
      ) {
        jobsComplete = seen.size === total;
        break;
      }
      const nextCursor = stringValue(pagination["nextCursor"]);
      if (!nextCursor || cursors.has(nextCursor)) {
        throw new Error("Jobs pagination did not advance");
      }
      cursor = nextCursor;
      cursors.add(cursor);
    }
    if (!jobsComplete) {
      result.limitations.push(
        "Jobs baseline is incomplete: page bound or returned inventory differs from advertised total.",
      );
    }
  } catch (error) {
    result.limitations.push(
      `Jobs baseline incomplete: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  let eventsComplete = false;
  try {
    let offset = 0;
    let from: string | undefined;
    let inventoryTotal: number | undefined;
    let lastDate: string | undefined;
    let windowSeen = new Set<string>();
    let expectedTotal: number | undefined;
    let snapshot: string | undefined;
    const seen = new Set<string>();
    for (let page = 0; page < 100; page += 1) {
      const searchArguments = from
        ? { limit: 50, offset, from }
        : { limit: 50, offset };
      const response = await request("/api/events/mcp", {
        jsonrpc: "2.0",
        id: `regional-baseline-${page}`,
        method: "tools/call",
        params: {
          name: "search_events",
          arguments: searchArguments,
        },
      });
      const rpcResult = asRow(response["result"]);
      if (rpcResult["isError"] || response["error"]) {
        throw new Error("Events MCP returned an error");
      }
      let body = asRow(rpcResult["structuredContent"]);
      if (!Array.isArray(body["events"])) {
        const content = Array.isArray(rpcResult["content"])
          ? rpcResult["content"].map(asRow)
          : [];
        const text = stringValue(
          content.find(
            (item) =>
              item["type"] === "text" &&
              stringValue(item["text"]) !== undefined,
          )?.["text"],
        );
        if (text !== undefined) {
          body = rowSchema.parse(JSON.parse(text));
        }
      }
      if (!Array.isArray(body["events"])) {
        throw new Error("Invalid events inventory");
      }
      const pagination = asRow(body["pagination"]);
      const coverage = asRow(body["coverage"]);
      const currentSnapshot = stringValue(coverage["generatedAt"]);
      const total = numberValue(pagination["totalMatching"]);
      if (total === undefined || !Number.isSafeInteger(total) || total < 0) {
        throw new Error("Events total unavailable");
      }
      if (currentSnapshot === undefined) {
        throw new Error("Events snapshot version unavailable");
      }
      if (expectedTotal !== undefined && expectedTotal !== total) {
        throw new Error("Events total changed while paging");
      }
      if (snapshot !== undefined && snapshot !== currentSnapshot) {
        throw new Error("Events snapshot changed while paging");
      }
      expectedTotal = total;
      inventoryTotal ??= total;
      snapshot = currentSnapshot;
      result.counts["eventsTotalMatching"] = inventoryTotal;
      for (const value of body["events"]) {
        const row = asRow(value);
        const id = stringValue(row["id"]);
        if (!id || windowSeen.has(id)) {
          throw new Error("Events repeated or missing identity");
        }
        windowSeen.add(id);
        const nextDate = stringValue(row["nextDate"]);
        if (nextDate && /^\d{4}-\d{2}-\d{2}/.test(nextDate)) {
          lastDate = nextDate.slice(0, 10);
        }
        if (!seen.has(id)) {
          seen.add(id);
          collect(row);
          result.counts.events += 1;
        }
      }
      if (pagination["nextOffset"] === null) {
        eventsComplete = seen.size === inventoryTotal;
        break;
      }
      const nextOffset = numberValue(pagination["nextOffset"]);
      if (
        nextOffset === undefined ||
        !Number.isSafeInteger(nextOffset) ||
        nextOffset <= offset
      ) {
        throw new Error("Events pagination did not advance");
      }
      if (nextOffset > 1000) {
        // Public MCP caps offsets. Continue with an overlapping date window;
        // global IDs deduplicate recurring events. The original total still
        // must be reached before the inventory is certified complete.
        if (!lastDate || lastDate === from) {
          throw new Error(
            "Events date window cannot advance beyond API offset cap",
          );
        }
        from = lastDate;
        offset = 0;
        expectedTotal = undefined;
        windowSeen = new Set<string>();
      } else {
        offset = nextOffset;
      }
    }
    if (!eventsComplete) {
      result.limitations.push(
        "Events baseline is incomplete: page bound or returned inventory differs from advertised total.",
      );
    }
  } catch (error) {
    result.limitations.push(
      `Events baseline incomplete: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  result.complete = jobsComplete && eventsComplete;
  result.limitations.push(
    "Comparison covers current public jobs and upcoming events only; absence does not prove regional novelty, and organization names or matching titles are not identity matches.",
  );
  result.urls = [...urls].sort();
  result.entityNames = [...entities].sort();
  result.recordTitles = [...titles].sort();
  return result;
}
