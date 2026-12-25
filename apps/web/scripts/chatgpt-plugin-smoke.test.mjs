import assert from "node:assert/strict";
import { test } from "node:test";

import {
  assertBoundedTimestamps,
  assertSelfContainedResource,
  assertToolContract,
  createPacedFetch,
  discoveryResourceUri,
  publicToolNames,
} from "./chatgpt-plugin-smoke.mjs";

const tools = () =>
  publicToolNames.map((name) => {
    const tool = {
      name,
      inputSchema: {},
      outputSchema: {},
      annotations: {
        readOnlyHint: name !== "report_job_issue",
        destructiveHint: false,
      },
    };
    if (name === "show_buffalo_opportunities") {
      tool._meta = {
        ui: { resourceUri: discoveryResourceUri, visibility: ["model", "app"] },
      };
    }
    return tool;
  });

test("acceptance allows share_find only as something a person reviews", () => {
  const shareFind = (readOnlyHint) => ({
    name: "share_find",
    inputSchema: {},
    outputSchema: {},
    annotations: { readOnlyHint, destructiveHint: false },
  });
  assertToolContract([...tools(), shareFind(false)]);
  assert.throws(
    () => assertToolContract([...tools(), shareFind(true)]),
    /share_find/,
  );
});

test("acceptance rejects a protected command even when marked read-only", () => {
  assertToolContract(tools());
  assert.throws(
    () =>
      assertToolContract([
        ...tools(),
        {
          name: "network_commit_change",
          annotations: { readOnlyHint: true, destructiveHint: false },
        },
      ]),
    /inventory changed/,
  );
  const linkedSearch = tools();
  linkedSearch.find(({ name }) => name === "search_jobs")._meta = {
    ui: { resourceUri: discoveryResourceUri },
  };
  assert.throws(
    () => assertToolContract(linkedSearch),
    /generic text contract/,
  );
});

test("acceptance takes the gated search gaps read, listed or not", () => {
  const gated = {
    name: "list_search_gaps",
    inputSchema: {},
    outputSchema: {},
    annotations: { readOnlyHint: true, destructiveHint: false },
  };
  assertToolContract([...tools(), gated]);
  assert.throws(() =>
    assertToolContract([
      ...tools(),
      { ...gated, annotations: { readOnlyHint: false } },
    ]),
  );
});

test("unknown source times remain null and future observations fail", () => {
  const now = Date.parse("2026-10-06T12:00:00.000Z");
  assertBoundedTimestamps(
    { checkedAt: null, coverage: { generatedAt: "2026-10-06T12:00:00.000Z" } },
    now,
  );
  assert.throws(
    () =>
      assertBoundedTimestamps({ checkedAt: "2026-10-07T12:00:00.000Z" }, now),
    /future observation/,
  );
  assert.throws(
    () =>
      assertBoundedTimestamps(
        { sources: [{ lastSuccessfulAt: "unknown" }] },
        now,
      ),
    /actual timestamp/,
  );
});

test("resource acceptance detects external assets and network escape", () => {
  const resource = {
    uri: discoveryResourceUri,
    mimeType: "text/html;profile=mcp-app",
    _meta: {
      ui: {
        csp: { connectDomains: [], resourceDomains: [], frameDomains: [] },
      },
    },
    text: '<html><script>const methods=["ui/initialize","ui/notifications/tool-result","tools/call"];</script></html>',
  };
  assertSelfContainedResource(resource);
  for (const added of [
    '<script src="https://example.com/widget.js"></script>',
    '<style>@import "https://example.com/font.css";</style>',
    '<script>fetch("https://example.com/analytics")</script>',
  ]) {
    assert.throws(() =>
      assertSelfContainedResource({ ...resource, text: resource.text + added }),
    );
  }
  assert.throws(
    () =>
      assertSelfContainedResource({
        ...resource,
        _meta: { ui: { csp: { connectDomains: ["https://example.com"] } } },
      }),
    /external connectDomains/,
  );
});

test("pacing includes concurrent handshake traffic and surfaces rate limits", async () => {
  const starts = [];
  const paced = createPacedFetch(async () => {
    starts.push(Date.now());
    return new Response(null, { status: 202 });
  }, 15);
  await Promise.all([
    paced("http://localhost/mcp"),
    paced("http://localhost/mcp"),
    paced("http://localhost/mcp"),
  ]);
  assert(starts[1] - starts[0] >= 10);
  assert(starts[2] - starts[1] >= 10);
  const limited = createPacedFetch(
    async () =>
      new Response(null, { status: 429, headers: { "retry-after": "60" } }),
    0,
  );
  await assert.rejects(
    () => limited("http://localhost/mcp"),
    /Rate limited.*60/,
  );
});
