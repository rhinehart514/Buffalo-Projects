#!/usr/bin/env node
/**
 * Who is actually using the public MCP servers, from the `[mcp-usage]` lines
 * the handlers log (src/lib/mcpUsage.ts).
 *
 *   pnpm mcp:usage                 last 7 days
 *   pnpm mcp:usage --since 30d     any `gcloud logging read --freshness` value
 *   pnpm mcp:usage --self-check    first send one tagged request from this
 *                                  machine and remember its caller hash, so
 *                                  your own sessions are labelled and excluded
 *   pnpm mcp:usage --json          machine-readable summary
 *
 * Callers are keyed hashes of the client's network address, so one caller is
 * one network (a home, an office, or an AI provider's shared egress), not
 * necessarily one person. Requests from our own tools carry a `firstParty`
 * name (the Slack bot polls every ten minutes) and count as yours. Reads
 * Cloud Logging for the App Hosting service; needs gcloud, logged in.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const PREFIX = "[mcp-usage]";
export const SELF_CHECK_CLIENT = "buffalo-usage-selfcheck";
const SELF_FILE = join(homedir(), ".buffalo-projects", "mcp-self-callers.json");
// The production Firebase project (.firebaserc) and its App Hosting service.
const PROJECT = process.env.BP_GCP_PROJECT ?? "buffalo-projects-4ca32";
const SERVICE = "web";
const SITE = "https://buffaloprojects.com";

/** `[mcp-usage] {...}` messages from `vercel logs --json` lines. */
export function parseUsageLines(jsonl) {
  return jsonl.split("\n").flatMap((line) => {
    if (!line.trim()) return [];
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      return [];
    }
    // Newer CLIs wrap records as {type: "log", data}; older ones print them flat.
    const record = row?.type === "log" ? row.data : row;
    const message = String(record?.message ?? "");
    const start = message.indexOf(PREFIX);
    if (start === -1) return [];
    try {
      const event = JSON.parse(message.slice(start + PREFIX.length).trim());
      return [
        { ...event, timestamp: new Date(record.timestamp).toISOString() },
      ];
    } catch {
      return [];
    }
  });
}

function bump(map, key, by = 1) {
  map[key] = (map[key] ?? 0) + by;
}

/** `gcloud logging read --format=json` entries as the flat lines parseUsageLines reads. */
export function cloudEntriesToLines(entries) {
  return entries
    .filter((entry) => entry?.textPayload)
    .map((entry) =>
      JSON.stringify({
        timestamp: entry.timestamp,
        message: String(entry.textPayload),
      }),
    )
    .join("\n");
}

/** Splits events into your own callers and everyone else. */
export function summarize(events, selfCallers = []) {
  const self = new Set(selfCallers);
  const callers = {};
  for (const event of events) {
    if (event.client === SELF_CHECK_CLIENT || event.firstParty)
      self.add(event.caller);
  }
  for (const event of events) {
    if (event.client === SELF_CHECK_CLIENT) continue;
    const caller = (callers[event.caller] ??= {
      caller: event.caller,
      self: self.has(event.caller),
      clients: {},
      endpoints: {},
      connections: 0,
      toolCalls: {},
      days: new Set(),
      firstSeen: event.timestamp,
      lastSeen: event.timestamp,
    });
    const client = event.client ?? event.userAgent?.split("/")[0] ?? "unknown";
    if (event.method === "initialize") {
      caller.connections += 1;
      bump(caller.clients, client);
    }
    if (event.method === "tools/call")
      bump(caller.toolCalls, event.tool ?? "unknown");
    bump(caller.endpoints, event.endpoint);
    caller.days.add(event.timestamp.slice(0, 10));
    if (event.timestamp < caller.firstSeen) caller.firstSeen = event.timestamp;
    if (event.timestamp > caller.lastSeen) caller.lastSeen = event.timestamp;
  }
  const rows = Object.values(callers).map((caller) => ({
    ...caller,
    days: caller.days.size,
    totalToolCalls: Object.values(caller.toolCalls).reduce((a, b) => a + b, 0),
  }));
  const side = (list) => {
    const toolCalls = {};
    const clients = {};
    const daily = {};
    for (const row of list) {
      for (const [tool, n] of Object.entries(row.toolCalls))
        bump(toolCalls, tool, n);
      for (const [client, n] of Object.entries(row.clients))
        bump(clients, client, n);
    }
    for (const event of events) {
      if (event.method !== "tools/call") continue;
      if (!list.some((row) => row.caller === event.caller)) continue;
      bump(daily, event.timestamp.slice(0, 10));
    }
    return {
      callers: list.length,
      callersWithToolCalls: list.filter((row) => row.totalToolCalls > 0).length,
      returningCallers: list.filter((row) => row.days > 1).length,
      connections: list.reduce((a, row) => a + row.connections, 0),
      toolCalls: list.reduce((a, row) => a + row.totalToolCalls, 0),
      byTool: toolCalls,
      byClient: clients,
      toolCallsByDay: daily,
    };
  };
  const others = rows.filter((row) => !row.self);
  return {
    events: events.length,
    others: side(others),
    you: side(rows.filter((row) => row.self)),
    topCallers: others
      .sort(
        (a, b) =>
          b.totalToolCalls - a.totalToolCalls || b.connections - a.connections,
      )
      .slice(0, 15),
  };
}

function fetchUsageLogs(since) {
  const filter = [
    'resource.type="cloud_run_revision"',
    `resource.labels.service_name="${SERVICE}"`,
    'textPayload:"[mcp-usage]"',
  ].join(" AND ");
  const out = execFileSync(
    "gcloud",
    [
      "logging",
      "read",
      filter,
      "--project",
      PROJECT,
      "--freshness",
      since,
      "--limit",
      "100000",
      "--format",
      "json",
    ],
    {
      encoding: "utf8",
      maxBuffer: 512 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 300_000,
    },
  );
  return cloudEntriesToLines(JSON.parse(out || "[]"));
}

function readSelfCallers() {
  return existsSync(SELF_FILE)
    ? JSON.parse(readFileSync(SELF_FILE, "utf8"))
    : [];
}

async function selfCheck() {
  const sentAt = Date.now();
  const response = await fetch(`${SITE}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: SELF_CHECK_CLIENT, version: "1" },
      },
    }),
  });
  if (!response.ok)
    throw new Error(`self-check request failed: ${response.status}`);
  // Runtime logs arrive within a few seconds; try for about a minute.
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    const found = parseUsageLines(fetchUsageLogs("10m")).find(
      (event) =>
        event.client === SELF_CHECK_CLIENT &&
        Date.parse(event.timestamp) >= sentAt - 60_000,
    );
    if (found) {
      const known = new Set(readSelfCallers());
      known.add(found.caller);
      mkdirSync(dirname(SELF_FILE), { recursive: true });
      writeFileSync(SELF_FILE, `${JSON.stringify([...known], null, 2)}\n`);
      return found.caller;
    }
  }
  throw new Error(
    "self-check line did not show up in the logs within a minute",
  );
}

function list(map) {
  const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
  return entries.length
    ? entries.map(([k, v]) => `${k} ${v}`).join(", ")
    : "none";
}

function print(summary, since) {
  const { others, you } = summary;
  console.log(
    `Public MCP usage, last ${since} (${summary.events} logged requests)\n`,
  );
  console.log("Everyone else");
  console.log(`  callers (networks)       ${others.callers}`);
  console.log(`  with a tool call         ${others.callersWithToolCalls}`);
  console.log(`  came back another day    ${others.returningCallers}`);
  console.log(`  connections              ${others.connections}`);
  console.log(`  tool calls               ${others.toolCalls}`);
  console.log(`  by tool                  ${list(others.byTool)}`);
  console.log(`  by client                ${list(others.byClient)}`);
  console.log(`  tool calls by day        ${list(others.toolCallsByDay)}`);
  console.log("\nYou (--self-check callers and our own tools)");
  console.log(
    `  callers ${you.callers}, connections ${you.connections}, tool calls ${you.toolCalls}`,
  );
  if (summary.topCallers.length) {
    console.log("\nTop other callers");
    for (const row of summary.topCallers) {
      console.log(
        `  ${row.caller}  ${String(row.totalToolCalls).padStart(4)} calls  ${String(row.connections).padStart(4)} conn  ${row.days}d  ${list(row.clients)}`,
      );
    }
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const sinceIndex = argv.indexOf("--since");
  const since = sinceIndex === -1 ? "7d" : argv[sinceIndex + 1];
  if (argv.includes("--self-check")) {
    console.error(`this machine's caller: ${await selfCheck()}`);
  }
  const summary = summarize(
    parseUsageLines(fetchUsageLogs(since)),
    readSelfCallers(),
  );
  if (argv.includes("--json")) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    print(summary, since);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
