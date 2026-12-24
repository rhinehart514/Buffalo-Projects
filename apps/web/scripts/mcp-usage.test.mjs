import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cloudEntriesToLines,
  dedupeEvents,
  parseUsageLines,
  SELF_CHECK_CLIENT,
  summarize,
  weekOf,
} from "./mcp-usage.mjs";

const line = (timestamp, event) =>
  JSON.stringify({
    type: "log",
    data: { timestamp, message: `[mcp-usage] ${JSON.stringify(event)}` },
  });

const base = {
  endpoint: "/mcp",
  tool: null,
  client: null,
  clientVersion: null,
  userAgent: null,
  country: "US",
};

test("parseUsageLines keeps only usage messages", () => {
  const jsonl = [
    line("2026-11-01T00:00:00Z", {
      ...base,
      method: "initialize",
      caller: "a",
    }),
    JSON.stringify({
      type: "log",
      data: { timestamp: "x", message: "[rate-limit] errored" },
    }),
    JSON.stringify({ type: "summary" }),
    "not json",
  ].join("\n");
  const events = parseUsageLines(jsonl);
  assert.equal(events.length, 1);
  assert.equal(events[0].caller, "a");
  assert.equal(events[0].timestamp, "2026-11-01T00:00:00.000Z");
});

test("parseUsageLines reads the older flat CLI format", () => {
  const flat = JSON.stringify({
    timestamp: Date.parse("2026-11-01T00:00:00Z"),
    message: `[mcp-usage] ${JSON.stringify({ ...base, method: "tools/list", caller: "b" })}`,
  });
  const [event] = parseUsageLines(flat);
  assert.equal(event.caller, "b");
  assert.equal(event.timestamp, "2026-11-01T00:00:00.000Z");
});

test("summarize separates the self-check caller from everyone else", () => {
  const events = [
    {
      ...base,
      timestamp: "2026-11-01T00:00:00Z",
      caller: "me",
      method: "initialize",
      client: SELF_CHECK_CLIENT,
    },
    {
      ...base,
      timestamp: "2026-11-01T00:01:00Z",
      caller: "me",
      method: "initialize",
      client: "codex-mcp-client",
    },
    {
      ...base,
      timestamp: "2026-11-01T00:02:00Z",
      caller: "me",
      method: "tools/call",
      tool: "search_jobs",
    },
    {
      ...base,
      timestamp: "2026-11-01T01:00:00Z",
      caller: "gpt",
      method: "initialize",
      client: "openai-mcp",
    },
    {
      ...base,
      timestamp: "2026-11-01T01:00:01Z",
      caller: "gpt",
      method: "tools/call",
      tool: "search_jobs",
    },
    {
      ...base,
      timestamp: "2026-11-02T01:00:01Z",
      caller: "gpt",
      method: "tools/call",
      tool: "get_job",
    },
    {
      ...base,
      timestamp: "2026-11-02T02:00:00Z",
      caller: "bot",
      method: "initialize",
      client: "codex-mcp-client",
    },
  ];
  const summary = summarize(events);
  assert.equal(summary.you.callers, 1);
  assert.equal(summary.you.toolCalls, 1);
  assert.equal(summary.others.callers, 2);
  assert.equal(summary.others.callersWithToolCalls, 1);
  assert.equal(summary.others.returningCallers, 1);
  assert.equal(summary.others.toolCalls, 2);
  assert.deepEqual(summary.others.byTool, { search_jobs: 1, get_job: 1 });
  assert.deepEqual(summary.others.byClient, {
    "openai-mcp": 1,
    "codex-mcp-client": 1,
  });
  assert.deepEqual(summary.others.toolCallsByDay, {
    "2026-11-01": 1,
    "2026-11-02": 1,
  });
  assert.equal(summary.topCallers[0].caller, "gpt");
});

test("summarize honours remembered self callers", () => {
  const events = [
    {
      ...base,
      timestamp: "2026-11-01T00:00:00Z",
      caller: "home",
      method: "initialize",
      client: "codex-mcp-client",
    },
  ];
  assert.equal(summarize(events, ["home"]).others.callers, 0);
});

test("cloudEntriesToLines turns Cloud Logging entries into usage events", () => {
  const entries = [
    {
      timestamp: "2026-12-04T19:37:40.123Z",
      textPayload: `[mcp-usage] ${JSON.stringify({ ...base, method: "tools/call", tool: "search_events", caller: "c" })}`,
    },
    { timestamp: "2026-12-04T19:37:41Z", jsonPayload: { message: "not text" } },
  ];
  const events = parseUsageLines(cloudEntriesToLines(entries));
  assert.equal(events.length, 1);
  assert.equal(events[0].tool, "search_events");
  assert.equal(events[0].timestamp, "2026-12-04T19:37:40.123Z");
});

test("summarize counts our own tools as yours, not as outside usage", () => {
  const events = [
    {
      ...base,
      timestamp: "2026-12-04T19:37:40Z",
      caller: "bot",
      method: "tools/call",
      tool: "search_events",
      firstParty: "buffalo-projects",
    },
    {
      ...base,
      timestamp: "2026-12-04T19:47:40Z",
      caller: "bot",
      method: "tools/call",
      tool: "search_events",
      firstParty: "buffalo-projects",
    },
    {
      ...base,
      timestamp: "2026-12-04T20:00:00Z",
      caller: "agent",
      method: "tools/call",
      tool: "search_jobs",
      firstParty: null,
    },
  ];
  const summary = summarize(events);
  assert.equal(summary.others.toolCalls, 1);
  assert.equal(summary.you.toolCalls, 2);
});

test("summarize separates probes from agents and real reads from connect calls", () => {
  const events = [
    // A scanner: connects, never lists or calls.
    {
      ...base,
      timestamp: "2026-12-07T18:00:00Z",
      caller: "scan",
      method: "initialize",
    },
    {
      ...base,
      timestamp: "2026-12-07T18:00:01Z",
      caller: "scan",
      method: "server/discover",
    },
    // A directory: connects and calls the vision tool only.
    {
      ...base,
      timestamp: "2026-12-07T18:00:00Z",
      caller: "dir",
      method: "tools/call",
      tool: "get_buffalo_projects_vision",
      via: "registry",
    },
    // A real agent, two days, two weeks.
    {
      ...base,
      timestamp: "2026-12-06T18:00:00Z",
      caller: "real",
      method: "tools/call",
      tool: "search_jobs",
      via: "claude",
    },
    {
      ...base,
      timestamp: "2026-12-08T18:00:00Z",
      caller: "real",
      method: "tools/call",
      tool: "get_job",
      via: "claude",
    },
  ];
  const { others, topCallers } = summarize(events);
  assert.equal(others.probes, 1);
  assert.equal(others.agents, 2);
  assert.equal(others.readers, 1);
  assert.equal(others.returningReaders, 1);
  assert.equal(others.realReads, 2);
  assert.deepEqual(others.byVia, { registry: 1, claude: 2 });
  assert.deepEqual(others.weekly, {
    "2026-11-30": { realReads: 1, readers: 1 },
    "2026-12-07": { realReads: 1, readers: 1 },
  });
  assert.equal(topCallers[0].caller, "real");
});

test("dedupeEvents drops a line read from both buckets", () => {
  const one = {
    ...base,
    timestamp: "2026-12-07T18:00:00Z",
    caller: "a",
    method: "tools/list",
    insertId: "x1",
  };
  assert.equal(
    dedupeEvents([one, { ...one }, { ...one, insertId: "x2" }]).length,
    2,
  );
});

test("weekOf returns the Monday of the UTC week", () => {
  assert.equal(weekOf("2026-12-07T23:59:59Z"), "2026-12-07");
  assert.equal(weekOf("2026-12-13T12:00:00Z"), "2026-12-07");
  assert.equal(weekOf("2026-12-06T12:00:00Z"), "2026-11-30");
});

test("feed reads are counted as their own readers, by feed and by where the link came from", () => {
  const read = (caller, timestamp, endpoint, via = null) => ({
    endpoint,
    method: "feed/read",
    tool: null,
    client: null,
    caller,
    via,
    firstParty: null,
    timestamp,
  });
  const events = [
    read("a", "2026-12-15T10:00:00Z", "/funding/feed.json", "chatgpt"),
    read("a", "2026-12-22T10:00:00Z", "/funding/feed.json", "chatgpt"),
    read("b", "2026-12-15T11:00:00Z", "/funding/calendar.ics"),
    {
      ...read("us", "2026-12-15T12:00:00Z", "/funding/feed.json"),
      firstParty: "probe",
    },
  ];
  const summary = summarize(events);
  assert.equal(summary.feeds.reads, 3);
  assert.equal(summary.feeds.readers, 2);
  assert.equal(summary.feeds.returningReaders, 1);
  assert.deepEqual(summary.feeds.byVia, { chatgpt: 2 });
  assert.equal(summary.feeds.byFeed["/funding/feed.json"], 2);
  // Feed reads never count as MCP callers.
  assert.equal(summary.others.callers, 0);
});

test("outcomes, refusals and account steps are counted apart from callers", () => {
  const call = (day, extra) => ({
    ...base,
    method: "tools/call",
    tool: "search_jobs",
    caller: "net-1",
    account: "acct-1",
    ok: true,
    results: 3,
    ms: 120,
    timestamp: `2026-12-${day}T12:00:00.000Z`,
    ...extra,
  });
  const summary = summarize([
    { method: "account/created", account: "acct-1", how: null },
    { method: "account/key-created", account: "acct-1", how: "app" },
    {
      ...base,
      method: "refused",
      reason: "no-key",
      caller: "net-1",
      timestamp: "2026-12-19T11:00:00.000Z",
    },
    {
      ...base,
      method: "refused",
      reason: "no-key",
      tool: "buffalo.project",
      caller: "net-2",
      timestamp: "2026-12-19T11:00:00.000Z",
    },
    call("19"),
    call("20", { results: 0, ms: 80 }),
    call("20", { ok: false, results: null, ms: 900 }),
    call("20", { caller: "bot", account: "acct-ours", firstParty: "slack" }),
  ]);
  assert.deepEqual(summary.accounts, {
    created: 1,
    gotKey: 1,
    keysBy: { app: 1 },
    called: 1,
    readers: 1,
    returningReaders: 1,
  });
  assert.deepEqual(summary.refusals, {
    refused: 2,
    callers: 2,
    callersSignedIn: 1,
    byReason: { "no-key": 2 },
    byTool: { "buffalo.project": 1 },
  });
  assert.deepEqual(summary.outcomes, {
    search_jobs: { calls: 3, errors: 1, empty: 1, ms: 120 },
  });
  // A refused call or an account step is nobody's connection or tool call.
  assert.equal(summary.others.callers, 1);
  assert.equal(summary.others.toolCalls, 3);
});

test("apps people use are told apart from directories and scanners", () => {
  const connect = (caller, client) => ({
    ...base,
    method: "initialize",
    tool: null,
    client,
    caller,
    timestamp: "2026-12-24T12:00:00.000Z",
  });
  const { peopleApps } = summarize([
    connect("home", "claude-code"),
    connect("office", "openai-mcp"),
    connect("bot", "mcpbeat"),
    {
      ...base,
      method: "tools/call",
      tool: "search_jobs",
      client: null,
      caller: "home",
      timestamp: "2026-12-24T12:01:00.000Z",
    },
  ]).others;
  assert.deepEqual(peopleApps, {
    networks: 2,
    readers: 1,
    byApp: { "claude-code": 1, "openai-mcp": 1 },
  });
});
