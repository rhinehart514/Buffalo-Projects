import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import PUBLIC_TOOLS from "../src/adapters/mcp/publicTools.json" with { type: "json" };

export const discoveryResourceUri = "ui://buffalo-projects/discovery/v2.html";
export const publicToolNames = [...PUBLIC_TOOLS].sort();
/** Public reads listed only while their gate is on, until they join the list. */
const GATED_READS = ["list_search_gaps"].filter(
  (name) => !publicToolNames.includes(name),
);
/** Listed only while BUFFALO_FINDS_ENABLED is on. */
const GATED_TOOL = "share_find";
/** Each leaves something for a person to review and changes no listing. */
const REVIEW_TOOLS = ["report_job_issue", GATED_TOOL];

export function assertToolContract(listed) {
  // Signed in, the person's own buffalo.* tools are listed too; the rest is
  // the public record and must stay exactly these reads.
  const tools = listed.filter(({ name }) => !name.startsWith("buffalo."));
  assert.deepEqual(
    tools
      .map(({ name }) => name)
      .filter((name) => name !== GATED_TOOL && !GATED_READS.includes(name))
      .sort(),
    publicToolNames,
    "Public tool inventory changed; no protected/private commands may appear",
  );
  for (const tool of tools) {
    assert(
      tool.annotations?.readOnlyHint === !REVIEW_TOOLS.includes(tool.name),
      `${tool.name} must be read-only`,
    );
    assert(
      tool.annotations?.destructiveHint === false,
      `${tool.name} must not be destructive`,
    );
    assert(tool.inputSchema, `${tool.name} needs a declared input schema`);
    // MCP output schemas are optional. Preserve the existing Building tools'
    // contracts; discovery verticals and this renderer declare typed outputs.
    if (
      [
        "search_jobs",
        "get_job",
        "list_job_sources",
        "get_jobs_report",
        "get_pay_by_role",
        "get_industry_employment",
        "search_events",
        "get_event",
        "list_event_sources",
        "show_buffalo_opportunities",
        ...REVIEW_TOOLS,
        "find_funding_calls",
        "find_places_to_sell",
        "find_training",
        "look_up_city_records",
        "search_arts_awards",
      ].includes(tool.name)
    ) {
      assert(tool.outputSchema, `${tool.name} needs a declared output schema`);
    }
    const linked =
      tool._meta?.ui?.resourceUri ?? tool._meta?.["ui/resourceUri"];
    if (tool.name === "show_buffalo_opportunities") {
      assert.equal(
        linked,
        discoveryResourceUri,
        "Renderer must link the versioned UI resource",
      );
      assert.deepEqual([...tool._meta.ui.visibility].sort(), ["app", "model"]);
    } else {
      assert.equal(
        linked,
        undefined,
        `${tool.name} must retain its generic text contract`,
      );
    }
  }
}

export function assertSelfContainedResource(resource) {
  assert.equal(resource.uri, discoveryResourceUri);
  assert.equal(resource.mimeType, "text/html;profile=mcp-app");
  const html = z.string().parse(resource.text);
  assert(html.includes("<html"), "Missing HTML document");
  const csp = resource._meta?.ui?.csp;
  assert(csp, "Widget must declare its CSP");
  for (const key of ["connectDomains", "resourceDomains", "frameDomains"]) {
    assert.deepEqual(csp[key] ?? [], [], `No external ${key} permitted`);
  }
  assert(
    !/<(?:script|link|img|iframe|audio|video|source|embed|object)\b[^>]*(?:src|href|data)\s*=/i.test(
      html,
    ),
    "Widget may not load external or separately served assets",
  );
  const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
    .map((match) => match[1])
    .join("\n");
  assert(
    !/@import\b|url\s*\(/i.test(css),
    "Widget CSS must not load external resources",
  );
  assert(
    !/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/i.test(
      html,
    ),
    "Widget must use the host bridge, not network APIs",
  );
  assert(
    !/\bimport\s*(?:\(|[^;]*\bfrom\s*["'])/i.test(html),
    "Inline scripts must not import external modules",
  );
  assert(
    html.includes("ui/initialize") &&
      html.includes("ui/notifications/tool-result"),
    "Widget must initialize and consume standard MCP Apps tool results",
  );
  assert(
    html.includes("tools/call"),
    "Widget needs the standard tool-call bridge",
  );
}

export function assertBoundedTimestamps(value, now = Date.now()) {
  if (Array.isArray(value)) {
    value.forEach((item) => assertBoundedTimestamps(item, now));
  } else {
    const object = z.record(z.string(), z.unknown()).safeParse(value);
    if (!object.success) return;
    for (const [key, item] of Object.entries(object.data)) {
      if (
        [
          "checkedAt",
          "verifiedAt",
          "generatedAt",
          "attemptedAt",
          "lastSuccessfulAt",
          "observedAt",
        ].includes(key)
      ) {
        const timestamp = z.string().nullable().parse(item);
        assert(
          timestamp === null || Number.isFinite(Date.parse(timestamp)),
          `${key} must be an actual timestamp or explicit null`,
        );
        if (timestamp !== null) {
          assert(
            Date.parse(timestamp) <= now + 300_000,
            `${key} cannot claim a future observation`,
          );
        }
      } else {
        assertBoundedTimestamps(item, now);
      }
    }
  }
}

function assertTextFallback(result, name) {
  assert(result.structuredContent, `${name} needs structured output`);
  assert(
    result.content?.some((block) => block.type === "text" && block.text.trim()),
    `${name} needs a useful text fallback`,
  );
  assert(!result.isError, `${name} returned an error`);
  assertBoundedTimestamps(result.structuredContent);
}

/** Pace every SDK request, including initialization notifications; never retry a tool silently. */
export function createPacedFetch(fetchImpl = fetch, intervalMs = 6_500) {
  assert(Number.isFinite(intervalMs) && intervalMs >= 0);
  let queued = Promise.resolve();
  let nextAt = 0;
  return async (input, init) => {
    const turn = queued.then(async () => {
      await delay(Math.max(0, nextAt - Date.now()));
      nextAt = Date.now() + intervalMs;
    });
    queued = turn.catch(() => {});
    await turn;
    const response = await fetchImpl(input, {
      ...init,
      signal: AbortSignal.any([
        AbortSignal.timeout(20_000),
        ...(init?.signal ? [init.signal] : []),
      ]),
    });
    assert.notEqual(
      response.status,
      429,
      `Rate limited; wait for Retry-After=${response.headers.get("retry-after") ?? "unknown"} then rerun`,
    );
    return response;
  };
}

export async function runPluginAcceptance(client, { allowEmpty = false } = {}) {
  assert.equal(
    client.getServerVersion()?.name,
    "io.github.rhinehart514/buffalo-projects",
    "Connect to combined /mcp",
  );
  const { tools } = await client.listTools();
  assertToolContract(tools);
  const listed = await client.listResources();
  assert(
    listed.resources.some(({ uri }) => uri === discoveryResourceUri),
    "UI resource not discoverable",
  );
  const resource = await client.readResource({ uri: discoveryResourceUri });
  assert.equal(
    resource.contents.length,
    1,
    "Widget must be one self-contained resource",
  );
  assertSelfContainedResource(resource.contents[0]);
  const call = async (name, args = {}) => {
    const result = await client.callTool({ name, arguments: args }, undefined, {
      timeout: 30_000,
    });
    assertTextFallback(result, name);
    return result.structuredContent;
  };
  const domains = [];
  const selected = { jobs: [], events: [] };
  for (const domain of ["jobs", "events"]) {
    const singular = domain === "jobs" ? "job" : "event";
    const search = await call(`search_${domain}`, { limit: 1 });
    const records = search[domain];
    assert(Array.isArray(records) && records.length <= 1);
    assert(
      allowEmpty || records.length > 0,
      `No usable ${domain}; pass --allow-empty only for explicit empty-state evidence`,
    );
    for (const record of records) {
      assert(
        Object.hasOwn(record, "checkedAt"),
        "Missing explicit source observation time",
      );
      const detail = await call(`get_${singular}`, { id: record.id });
      assert.equal(
        detail[singular]?.id,
        record.id,
        "Search/detail identity mismatch",
      );
      const link = domain === "jobs" ? record.applicationUrl : record.sourceUrl;
      const url = new URL(link);
      assert(
        url.protocol === "https:" && !url.username && !url.password,
        "Missing authoritative HTTPS continuation",
      );
      selected[domain].push(record.id);
    }
    const nextValue =
      domain === "jobs"
        ? search.pagination.nextCursor
        : search.pagination.nextOffset;
    const continued = nextValue !== null;
    if (continued) {
      const next = await call(`search_${domain}`, {
        limit: 1,
        [domain === "jobs" ? "cursor" : "offset"]: nextValue,
      });
      assert(
        next[domain].length > 0,
        "Continuation must return another record",
      );
      assert(
        next[domain].every(
          (item) => !records.some((first) => first.id === item.id),
        ),
        "Pagination repeated an ID",
      );
    }
    const missing = await call(`get_${singular}`, {
      id: "acceptance-missing-public-record",
    });
    assert.equal(
      missing[singular],
      null,
      "Missing identifiers must not fabricate a record",
    );
    const sources = await call(`list_${singular}_sources`);
    assert(Array.isArray(sources.sources), "Missing source health ledger");
    domains.push({
      domain,
      returned: records.length,
      totalMatching: search.pagination.totalMatching,
      pagination: continued ? "exercised" : "not available in this inventory",
      checkedAt: records.map((record) => record.checkedAt),
      artifactGeneratedAt: search.coverage.generatedAt,
      sourceRuns: sources.sources.length,
    });
  }
  // Even an explicitly empty inventory exercises the renderer's missing-ID path.
  const rendered = await call("show_buffalo_opportunities", {
    jobs: [...selected.jobs, "acceptance-missing-public-record"],
    events: selected.events,
  });
  assert(
    rendered.jobs && rendered.events,
    "Renderer needs typed Jobs and Events",
  );
  assert.deepEqual(
    rendered.jobs.map(({ id }) => id),
    selected.jobs,
  );
  assert.deepEqual(
    rendered.events.map(({ id }) => id),
    selected.events,
  );
  assert(
    rendered.unavailable.some(
      (ref) =>
        ref.kind === "job" && ref.id === "acceptance-missing-public-record",
    ),
    "Renderer must disclose missing IDs",
  );
  for (const [name, args] of [
    ["network_commit_change", {}],
    ["search_events", { resume: "synthetic-unsupported-field" }],
    ["search_jobs", { limit: 0 }],
    ["show_buffalo_opportunities", { jobs: [], events: [] }],
    [
      "show_buffalo_opportunities",
      { jobs: ["missing"], records: [{ id: "invented" }] },
    ],
  ]) {
    let rejected = false;
    try {
      const result = await client.callTool(
        { name, arguments: args },
        undefined,
        { timeout: 30_000 },
      );
      rejected = result.isError === true;
    } catch (error) {
      // A timeout, HTTP failure or unavailable server is failed evidence, not a
      // successful rejection of an unsupported command.
      if (
        !(error instanceof McpError) ||
        ![ErrorCode.InvalidParams, ErrorCode.MethodNotFound].includes(
          error.code,
        )
      ) {
        throw error;
      }
      rejected = true;
    }
    assert(rejected, `${name} accepted an unsupported command or input`);
  }
  return {
    toolCount: tools.length,
    resourceUri: discoveryResourceUri,
    domains,
    protocolAcceptance: "passed",
    hostInstallation: "not observed",
    productionFreshness: "not established",
  };
}

async function main() {
  const args = process.argv.slice(2);
  const knownFlags = new Set(["--allow-empty"]);
  assert(
    args.filter((arg) => !arg.startsWith("--")).length <= 1,
    "Provide one base URL",
  );
  assert(
    args
      .filter((arg) => arg.startsWith("--"))
      .every((arg) => knownFlags.has(arg)),
    "Unknown option",
  );
  const base = new URL(
    args.find((arg) => !arg.startsWith("--")) ?? "http://localhost:3000",
  );
  assert(
    ["http:", "https:"].includes(base.protocol) &&
      !base.username &&
      !base.password &&
      !base.search &&
      !base.hash,
    "Provide an HTTP(S) URL without credentials, query, or fragment",
  );
  const endpoint = new URL("/mcp", base);
  const agentKey = process.env.BUFFALO_AGENT_KEY;
  const client = new Client(
    { name: "buffalo-chatgpt-plugin-acceptance", version: "1.0.0" },
    {
      capabilities: {
        extensions: {
          "io.modelcontextprotocol/ui": {
            mimeTypes: ["text/html;profile=mcp-app"],
          },
        },
      },
    },
  );
  const startedAt = new Date().toISOString();
  try {
    // Marks these calls as ours, so no count takes them for a person's.
    const headers = { "x-buffalo-client": "chatgpt-plugin-smoke" };
    if (agentKey) {
      headers.Authorization = `Bearer ${agentKey}`;
    }
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        fetch: createPacedFetch(),
        // The public tools need no account; a key checks the signed-in server.
        requestInit: { headers },
      }),
      { timeout: 30_000 },
    );
    const result = await runPluginAcceptance(client, {
      allowEmpty: args.includes("--allow-empty"),
    });
    console.log(
      JSON.stringify(
        {
          startedAt,
          completedAt: new Date().toISOString(),
          endpoint: endpoint.href,
          ...result,
        },
        null,
        2,
      ),
    );
  } finally {
    await client.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error(`Plugin acceptance failed: ${error.message}`);
    process.exitCode = 1;
  });
}
