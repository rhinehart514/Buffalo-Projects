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
 * name and count as yours.
 *
 * Who counts as using it: a caller that only connects (initialize, discovery)
 * is a probe, usually a scanner or a directory checking we're up. A caller
 * that lists or calls tools is an agent. Real reads are tool calls other than
 * the vision tool, which directories call on connect. `via` is the listing a
 * caller came from (`/mcp?via=<listing>`).
 *
 * From 2026-12-19 a line also says what a tool call came to (ok, results,
 * ms), a refused call is a line of its own, and a signed-in line carries
 * `account`, a keyed hash of the person: the better count of people. Since
 * 2026-12-24 public tools answer with no account, so most readers have none;
 * the count of people's apps (`PEOPLE_APPS`) is what tells them from crawlers.
 *
 * Reads Cloud Logging for the App Hosting service: the `mcp-usage` log bucket
 * (kept ten years, see docs/operations.md) plus the default bucket (30 days),
 * deduplicated. Needs gcloud, logged in.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import LOG from "../src/ops/mcpUsageLog.json" with { type: "json" };

export const PREFIX = LOG.prefix;
export const SELF_CHECK_CLIENT = "buffalo-usage-selfcheck";
const SELF_FILE = join(homedir(), ".buffalo-projects", "mcp-self-callers.json");
// The production Firebase project (.firebaserc) and its App Hosting service.
const PROJECT = process.env.BP_GCP_PROJECT ?? "buffalo-projects-4ca32";
const SERVICE = "web";
const SITE = "https://buffaloprojects.com";
/** Long-retention bucket the `mcp-usage` sink writes to. */
export const USAGE_BUCKET = "mcp-usage";
/** Called by directories on connect, so it isn't evidence of use. */
export const CONNECT_TOOLS = new Set(["get_buffalo_projects_vision"]);
/** Feed, calendar and JSON API reads (`logFeedRead`), counted apart from MCP calls. */
export const FEED_READ_METHOD = LOG.methods.feedRead;
/** A call turned away before it reached a tool (`logMcpRefusal`). */
export const REFUSED_METHOD = LOG.methods.refused;
/** Account steps (`logAccountStep`): no caller, only the account's hash. */
export const ACCOUNT_CREATED = LOG.methods.accountCreated;
export const KEY_CREATED = LOG.methods.keyCreated;
const isAccountStep = (event) => String(event.method).startsWith("account/");
/**
 * Names the apps people talk to give themselves when they connect. Everything
 * else that connects is mostly directories and scanners (12/24: over 200 of
 * them in 30 days, against a handful of these).
 */
const PEOPLE_APPS =
  /^(?:claude|openai-mcp|chatgpt|codex|cursor|visual studio code|vscode|gemini|windsurf|goose|zed|copilot|github-copilot)/iu;
const PROBE_METHODS = new Set([
  "initialize",
  "server/discover",
  "ping",
  "notifications/initialized",
]);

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
        {
          ...event,
          timestamp: new Date(record.timestamp).toISOString(),
          insertId: record.insertId ?? null,
        },
      ];
    } catch {
      return [];
    }
  });
}

/** One event per log entry, when the same line was read from two buckets. */
export function dedupeEvents(events) {
  const seen = new Set();
  return events.filter((event) => {
    const key =
      event.insertId ?? `${event.timestamp}|${event.caller}|${event.method}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Monday of the event's UTC week, as YYYY-MM-DD. */
export function weekOf(timestamp) {
  const day = new Date(timestamp);
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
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
        insertId: entry.insertId,
      }),
    )
    .join("\n");
}

/** Splits events into your own callers and everyone else. */
/** Who follows the feeds and calendars: readers, returning readers, by feed and by ?via=. */
export function summarizeFeeds(events, self = new Set()) {
  const reads = events.filter(
    (event) =>
      event.method === FEED_READ_METHOD &&
      !event.firstParty &&
      !self.has(event.caller),
  );
  const days = {};
  const byFeed = {};
  const byVia = {};
  const weekly = {};
  for (const event of reads) {
    (days[event.caller] ??= new Set()).add(event.timestamp.slice(0, 10));
    bump(byFeed, event.endpoint);
    if (event.via) bump(byVia, event.via);
    const week = (weekly[weekOf(event.timestamp)] ??= {
      reads: 0,
      readers: new Set(),
    });
    week.reads += 1;
    week.readers.add(event.caller);
  }
  return {
    reads: reads.length,
    readers: Object.keys(days).length,
    returningReaders: Object.values(days).filter((set) => set.size > 1).length,
    byFeed,
    byVia,
    weekly: Object.fromEntries(
      Object.entries(weekly)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([week, row]) => [
          week,
          { reads: row.reads, readers: row.readers.size },
        ]),
    ),
  };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

/** What outside tool calls came to, per tool: errors, empty answers, median time. */
export function summarizeOutcomes(events, self = new Set()) {
  const byTool = {};
  for (const event of events) {
    if (
      event.method !== "tools/call" ||
      event.ok === undefined ||
      event.firstParty ||
      self.has(event.caller)
    )
      continue;
    const row = (byTool[event.tool ?? "unknown"] ??= {
      calls: 0,
      errors: 0,
      empty: 0,
      ms: [],
    });
    row.calls += 1;
    if (!event.ok) row.errors += 1;
    if (event.results === 0) row.empty += 1;
    if (Number.isFinite(event.ms)) row.ms.push(event.ms);
  }
  return Object.fromEntries(
    Object.entries(byTool)
      .sort(([, a], [, b]) => b.calls - a.calls)
      .map(([tool, row]) => [tool, { ...row, ms: median(row.ms) }]),
  );
}

/** Calls turned away, and how many of those networks signed in afterwards. */
export function summarizeRefusals(events, self = new Set()) {
  const outside = (event) => !event.firstParty && !self.has(event.caller);
  const refused = events.filter(
    (event) => event.method === REFUSED_METHOD && outside(event),
  );
  const callers = new Set(refused.map((event) => event.caller));
  const signedIn = new Set(
    events
      .filter((event) => event.account && callers.has(event.caller))
      .map((event) => event.caller),
  );
  const byReason = {};
  const byTool = {};
  for (const event of refused) {
    bump(byReason, event.reason ?? "unknown");
    if (event.tool) bump(byTool, event.tool);
  }
  return {
    refused: refused.length,
    callers: callers.size,
    callersSignedIn: signedIn.size,
    byReason,
    byTool,
  };
}

/**
 * Accounts on their way to using an agent: made, got a key, called a tool,
 * made a real read, read on another day. Accounts our own tools use are left
 * out of the last three.
 */
export function summarizeAccounts(events, self = new Set()) {
  const created = new Set();
  const keyed = new Set();
  const keysBy = {};
  const ours = new Set();
  const called = new Set();
  const readDays = {};
  for (const event of events) {
    if (!event.account) continue;
    if (event.method === ACCOUNT_CREATED) created.add(event.account);
    if (event.method === KEY_CREATED) {
      keyed.add(event.account);
      bump(keysBy, event.how ?? "unknown");
    }
    if (event.firstParty || self.has(event.caller)) ours.add(event.account);
  }
  for (const event of events) {
    if (
      !event.account ||
      ours.has(event.account) ||
      event.method !== "tools/call"
    )
      continue;
    called.add(event.account);
    if (!CONNECT_TOOLS.has(event.tool))
      (readDays[event.account] ??= new Set()).add(event.timestamp.slice(0, 10));
  }
  return {
    created: created.size,
    gotKey: keyed.size,
    keysBy,
    called: called.size,
    readers: Object.keys(readDays).length,
    returningReaders: Object.values(readDays).filter((days) => days.size > 1)
      .length,
  };
}

/** Networks that connected from an app people use, how many read, and which apps. */
function peopleApps(rows) {
  const using = rows.filter((row) =>
    Object.keys(row.clients).some((client) => PEOPLE_APPS.test(client)),
  );
  const byApp = {};
  for (const row of using)
    for (const client of Object.keys(row.clients))
      if (PEOPLE_APPS.test(client)) bump(byApp, client);
  return {
    networks: using.length,
    readers: using.filter((row) => row.realReads > 0).length,
    byApp,
  };
}

export function summarize(allEvents, selfCallers = []) {
  const self = new Set(selfCallers);
  const events = allEvents.filter(
    (event) =>
      event.method !== FEED_READ_METHOD &&
      event.method !== REFUSED_METHOD &&
      !isAccountStep(event),
  );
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
      via: {},
      agent: false,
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
    if (!PROBE_METHODS.has(event.method)) caller.agent = true;
    if (event.via) bump(caller.via, event.via);
    bump(caller.endpoints, event.endpoint);
    caller.days.add(event.timestamp.slice(0, 10));
    if (event.timestamp < caller.firstSeen) caller.firstSeen = event.timestamp;
    if (event.timestamp > caller.lastSeen) caller.lastSeen = event.timestamp;
  }
  const rows = Object.values(callers).map((caller) => ({
    ...caller,
    days: caller.days.size,
    totalToolCalls: Object.values(caller.toolCalls).reduce((a, b) => a + b, 0),
    realReads: Object.entries(caller.toolCalls)
      .filter(([tool]) => !CONNECT_TOOLS.has(tool))
      .reduce((a, [, n]) => a + n, 0),
  }));
  const side = (list) => {
    const toolCalls = {};
    const clients = {};
    const daily = {};
    const via = {};
    const weekly = {};
    const inList = new Set(list.map((row) => row.caller));
    for (const row of list) {
      for (const [source, n] of Object.entries(row.via)) bump(via, source, n);
      for (const [tool, n] of Object.entries(row.toolCalls))
        bump(toolCalls, tool, n);
      for (const [client, n] of Object.entries(row.clients))
        bump(clients, client, n);
    }
    for (const event of events) {
      if (event.method !== "tools/call") continue;
      if (!inList.has(event.caller)) continue;
      bump(daily, event.timestamp.slice(0, 10));
      if (CONNECT_TOOLS.has(event.tool)) continue;
      const week = (weekly[weekOf(event.timestamp)] ??= {
        realReads: 0,
        callers: new Set(),
      });
      week.realReads += 1;
      week.callers.add(event.caller);
    }
    return {
      callers: list.length,
      callersWithToolCalls: list.filter((row) => row.totalToolCalls > 0).length,
      returningCallers: list.filter((row) => row.days > 1).length,
      probes: list.filter((row) => !row.agent).length,
      agents: list.filter((row) => row.agent).length,
      readers: list.filter((row) => row.realReads > 0).length,
      returningReaders: list.filter((row) => row.realReads > 0 && row.days > 1)
        .length,
      realReads: list.reduce((a, row) => a + row.realReads, 0),
      byVia: via,
      weekly: Object.fromEntries(
        Object.entries(weekly)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([week, { realReads, callers }]) => [
            week,
            { realReads, readers: callers.size },
          ]),
      ),
      peopleApps: peopleApps(list),
      connections: list.reduce((a, row) => a + row.connections, 0),
      toolCalls: list.reduce((a, row) => a + row.totalToolCalls, 0),
      byTool: toolCalls,
      byClient: clients,
      toolCallsByDay: daily,
    };
  };
  const others = rows.filter((row) => !row.self);
  const stamps = events.map((event) => event.timestamp).sort();
  return {
    events: events.length,
    feeds: summarizeFeeds(allEvents, self),
    outcomes: summarizeOutcomes(events, self),
    refusals: summarizeRefusals(allEvents, self),
    accounts: summarizeAccounts(allEvents, self),
    firstEvent: stamps[0] ?? null,
    lastEvent: stamps.at(-1) ?? null,
    others: side(others),
    you: side(rows.filter((row) => row.self)),
    topCallers: others
      .sort(
        (a, b) =>
          b.realReads - a.realReads ||
          b.totalToolCalls - a.totalToolCalls ||
          b.connections - a.connections,
      )
      .slice(0, 15)
      .map(({ days, ...row }) => ({ ...row, days })),
  };
}

function readLogs(since, bucketArgs) {
  const filter = [
    'resource.type="cloud_run_revision"',
    `resource.labels.service_name="${SERVICE}"`,
    `textPayload:"${PREFIX}"`,
  ].join(" AND ");
  const out = execFileSync(
    "gcloud",
    [
      "logging",
      "read",
      filter,
      "--project",
      PROJECT,
      ...bucketArgs,
      "--freshness",
      since,
      "--limit",
      "200000",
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
  return JSON.parse(out || "[]");
}

function fetchUsageLogs(since) {
  const entries = readLogs(since, []);
  try {
    entries.push(
      ...readLogs(since, [
        "--bucket",
        USAGE_BUCKET,
        "--location",
        "global",
        "--view",
        "_AllLogs",
      ]),
    );
  } catch {
    // Bucket missing or unreadable: the default bucket's 30 days still count.
  }
  return cloudEntriesToLines(entries);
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
  const day = (stamp) => (stamp ? stamp.slice(0, 10) : "none");
  console.log(
    `Public MCP usage, last ${since} (${summary.events} logged requests, ${day(summary.firstEvent)} to ${day(summary.lastEvent)})\n`,
  );
  console.log("Everyone else");
  console.log(`  agents (listed or called tools)  ${others.agents}`);
  console.log(`  probes (connected only)          ${others.probes}`);
  console.log(`  readers (a real read)            ${others.readers}`);
  console.log(`  readers back another day         ${others.returningReaders}`);
  console.log(`  real reads                       ${others.realReads}`);
  console.log(`  all tool calls                   ${others.toolCalls}`);
  const apps = others.peopleApps;
  console.log(
    `  from Claude, ChatGPT, Cursor...  ${apps.networks} networks, ${apps.readers} of them read (${list(apps.byApp)})`,
  );
  console.log(`  by tool                          ${list(others.byTool)}`);
  console.log(`  by client                        ${list(others.byClient)}`);
  console.log(`  by listing (?via=)               ${list(others.byVia)}`);
  const weeks = Object.entries(others.weekly);
  console.log("\n  week of      readers  real reads");
  if (!weeks.length) console.log("  none");
  for (const [week, row] of weeks) {
    console.log(
      `  ${week}  ${String(row.readers).padStart(7)}  ${String(row.realReads).padStart(10)}`,
    );
  }
  const { accounts, refusals } = summary;
  console.log(
    "\nAccounts (lines from 2026-12-19; ours left out after the key)",
  );
  console.log(`  made                             ${accounts.created}`);
  console.log(
    `  got an agent key                 ${accounts.gotKey} (${list(accounts.keysBy)})`,
  );
  console.log(`  called a tool                    ${accounts.called}`);
  console.log(`  made a real read                 ${accounts.readers}`);
  console.log(
    `  read on another day              ${accounts.returningReaders}`,
  );
  console.log("\nTurned away before a tool");
  console.log(
    `  calls ${refusals.refused} from ${refusals.callers} networks (${list(refusals.byReason)}); ${refusals.callersSignedIn} of those networks signed in`,
  );
  console.log(`  reached for                      ${list(refusals.byTool)}`);
  const outcomes = Object.entries(summary.outcomes);
  console.log("\nWhat tool calls came to   calls  errors  empty  median ms");
  if (!outcomes.length) console.log("  none");
  for (const [tool, row] of outcomes) {
    console.log(
      `  ${tool.padEnd(24)}${String(row.calls).padStart(5)}  ${String(row.errors).padStart(6)}  ${String(row.empty).padStart(5)}  ${String(row.ms ?? "-").padStart(9)}`,
    );
  }
  const { feeds } = summary;
  console.log(
    "\nFeeds, calendars and JSON APIs (reads that reached the server)",
  );
  console.log(`  readers                          ${feeds.readers}`);
  console.log(`  readers back another day         ${feeds.returningReaders}`);
  console.log(`  reads                            ${feeds.reads}`);
  console.log(`  by feed                          ${list(feeds.byFeed)}`);
  console.log(`  by where the link came from      ${list(feeds.byVia)}`);
  console.log("\nYou (--self-check callers and our own tools)");
  console.log(
    `  callers ${you.callers}, connections ${you.connections}, tool calls ${you.toolCalls}`,
  );
  if (summary.topCallers.length) {
    console.log(
      "\nTop other callers         reads  calls  days  clients / listing",
    );
    for (const row of summary.topCallers) {
      console.log(
        `  ${row.caller}  ${String(row.realReads).padStart(9)}  ${String(row.totalToolCalls).padStart(5)}  ${String(row.days).padStart(4)}  ${list(row.clients)}${Object.keys(row.via).length ? ` / ${list(row.via)}` : ""}`,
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
    dedupeEvents(parseUsageLines(fetchUsageLogs(since))),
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
