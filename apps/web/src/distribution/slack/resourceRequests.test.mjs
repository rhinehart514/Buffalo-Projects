import assert from "node:assert/strict";
import test from "node:test";
import {
  interpretResourceRequest,
  searchResources,
} from "./resourceRequests.mjs";
const { Response } = globalThis;

const rpc = (handlers) => async (_url, options) => {
  const body = JSON.parse(options.body);
  return new Response(
    JSON.stringify({ result: handlers[body.method](body.params) }),
  );
};

test("resource questions become catalog kinds and stage, never free text", () => {
  assert.deepEqual(
    interpretResourceRequest("accelerators for an early-stage startup")
      .criteria,
    {
      kinds: ["accelerator"],
      stage: "early-revenue",
      limit: 5,
    },
  );
  assert.deepEqual(
    interpretResourceRequest("grants or loans for my bakery").criteria.kinds,
    ["capital", "grant"],
  );
  assert.deepEqual(
    interpretResourceRequest("what programs are there").criteria.kinds,
    ["resource-directory"],
  );
  assert.ok(interpretResourceRequest("hello").help);
});

test("resource search fails closed while the public server does not list the tool", async () => {
  let calls = 0;
  const fetcher = rpc({
    "tools/list": () => {
      calls++;
      return { tools: [{ name: "search_jobs" }, { name: "search_events" }] };
    },
    "tools/call": () => {
      throw new Error("must not call an unlisted tool");
    },
  });
  const result = await searchResources(
    { kinds: ["grant"], limit: 5 },
    { fetcher },
  );
  assert.equal(result.available, false);
  assert.deepEqual(result.matches, []);
  assert.equal(calls, 1);
});

test("when listed, only typed criteria are sent and only https official links are kept", async () => {
  let sent;
  const fetcher = rpc({
    "tools/list": () => ({ tools: [{ name: "search_opportunities" }] }),
    "tools/call": (params) => {
      sent = params;
      return {
        structuredContent: {
          results: [
            {
              opportunity: {
                id: "a",
                name: "Launch NY",
                provider: "Launch NY",
                officialUrl: "https://launchny.org",
                reviewedAt: "2026-09-25",
                availability: { status: "rolling", deadline: null },
              },
            },
            { opportunity: { name: "Bad", officialUrl: "http://bad.example" } },
          ],
        },
      };
    },
  });
  const result = await searchResources(
    { kinds: ["capital"], stage: "idea", limit: 5 },
    { fetcher },
  );
  assert.deepEqual(sent.arguments, {
    description: "A Buffalo venture at the idea stage looking for capital",
    kinds: ["capital"],
    stage: "idea",
    limit: 5,
  });
  assert.equal(result.available, true);
  assert.deepEqual(
    result.matches.map((row) => row.name),
    ["Launch NY"],
  );
});
