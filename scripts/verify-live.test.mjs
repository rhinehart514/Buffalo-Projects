import assert from "node:assert/strict";
import { test } from "node:test";
import { planRollout, runSmoke, waitForRollout, waitForSha } from "./verify-live.mjs";

const BASE = "https://example.test";

function fakeFetch(routes) {
  return async (url, init) => {
    const { pathname } = new URL(url);
    const key = `${init?.method ?? "GET"} ${pathname}`;
    const route = routes[key];
    if (!route) return new Response("missing", { status: 404 });
    return new Response(route.body, {
      status: route.status ?? 200,
      headers: route.headers,
    });
  };
}

const HEALTHY = {
  "GET /api/jobs": { body: JSON.stringify({ jobs: [{}], coverage: {} }) },
  "GET /jobs": { body: "ok" },
  "GET /sitemap.xml": {
    body: `<urlset><url><loc>${BASE}/jobs/employer/acme</loc></url></urlset>`,
  },
  "GET /jobs/employer/acme": { body: "ok" },
  "POST /mcp": {
    headers: { "content-type": "text/event-stream" },
    body: 'event: message\ndata: {"result":{"tools":[{"name":"x"}]}}',
  },
};

test("reads a plain JSON tools/list even when a description says data:", async () => {
  const lines = [];
  const failed = await runSmoke({
    base: BASE,
    fetcher: fakeFetch({
      ...HEALTHY,
      "POST /mcp": {
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          result: {
            tools: [{ name: "get_builder", description: "Public data: name, bio" }],
          },
        }),
      },
    }),
    log: (line) => lines.push(line),
  });
  assert.equal(failed, 0, lines.join("\n"));
});

test("a healthy site passes every smoke check", async () => {
  const lines = [];
  const failed = await runSmoke({
    base: BASE,
    fetcher: fakeFetch(HEALTHY),
    log: (line) => lines.push(line),
  });
  assert.equal(failed, 0, lines.join("\n"));
  assert.equal(lines.length, 4);
});

test("a broken jobs API and an empty MCP fail by name", async () => {
  const lines = [];
  const failed = await runSmoke({
    base: BASE,
    fetcher: fakeFetch({
      ...HEALTHY,
      "GET /api/jobs": { status: 500, body: "boom" },
      "POST /mcp": { body: '{"result":{"tools":[]}}' },
    }),
    log: (line) => lines.push(line),
  });
  assert.equal(failed, 2);
  assert.match(lines.join("\n"), /FAIL {2}GET \/api\/jobs.*500/u);
  assert.match(lines.join("\n"), /FAIL {2}POST \/mcp tools\/list: listed no tools/u);
});

test("a cold rollout's timeouts and 503s are retried until the site answers", async () => {
  const lines = [];
  const waits = [];
  const misses = { "GET /jobs": 2, "GET /api/jobs": 1 };
  const healthy = fakeFetch(HEALTHY);
  const failed = await runSmoke({
    base: BASE,
    fetcher: async (url, init) => {
      const { pathname } = new URL(url);
      const key = `${init?.method ?? "GET"} ${pathname}`;
      if (misses[key] > 0) {
        misses[key] -= 1;
        if (key === "GET /api/jobs") return new Response("starting", { status: 503 });
        throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
      }
      return healthy(url, init);
    },
    log: (line) => lines.push(line),
    sleep: async (ms) => {
      waits.push(ms);
    },
  });
  assert.equal(failed, 0, lines.join("\n"));
  assert.deepEqual(waits, [10_000, 10_000, 20_000]);
  assert.equal(lines.filter((line) => line.startsWith("  RETRY")).length, 3);
});

test("a site that stays cold fails after three tries in about 90 seconds", async () => {
  const lines = [];
  const waits = [];
  const failed = await runSmoke({
    base: BASE,
    fetcher: fakeFetch({ ...HEALTHY, "GET /jobs": { status: 504, body: "" } }),
    log: (line) => lines.push(line),
    sleep: async (ms) => {
      waits.push(ms);
    },
  });
  assert.equal(failed, 1);
  assert.deepEqual(waits, [10_000, 20_000]);
  // Three 20s tries plus the waits stay near 90 seconds.
  assert.ok(3 * 20_000 + waits.reduce((a, b) => a + b, 0) <= 90_000);
  assert.match(lines.join("\n"), /FAIL {2}GET \/jobs: answered 504/u);
});

test("a real failure is not retried", async () => {
  const waits = [];
  const failed = await runSmoke({
    base: BASE,
    fetcher: fakeFetch({ ...HEALTHY, "GET /api/jobs": { status: 500, body: "boom" } }),
    log: () => {},
    sleep: async (ms) => {
      waits.push(ms);
    },
  });
  assert.equal(failed, 1);
  assert.deepEqual(waits, []);
});

test("waits until health reports the deployed commit, and gives up at the deadline", async () => {
  let calls = 0;
  const shas = ["old", "old", "new"];
  const fetcher = async () =>
    new Response(JSON.stringify({ sha: shas[Math.min(calls++, 2)] }));
  const seen = await waitForSha({
    base: BASE,
    sha: "new",
    minutes: 5,
    fetcher,
    sleep: async () => {},
    log: () => {},
  });
  assert.equal(seen, "new");
  assert.equal(calls, 3);

  const stuck = await waitForSha({
    base: BASE,
    sha: "new",
    minutes: 0,
    fetcher: async () => new Response(JSON.stringify({ sha: "old" })),
    sleep: async () => {},
    log: () => {},
  });
  assert.equal(stuck, "old");
});

test("waits for App Hosting's rollout of the commit and reports how it ended", async () => {
  const build = "projects/p/locations/l/backends/web/builds/build-1";
  let polls = 0;
  const fetcher = async (url) => {
    if (url.includes("/builds")) {
      polls += 1;
      return new Response(
        JSON.stringify({
          builds:
            polls < 2
              ? []
              : [{ name: build, state: "READY", source: { codebase: { hash: "abc" } } }],
        }),
      );
    }
    return new Response(
      JSON.stringify({
        rollouts: [{ build, state: polls < 3 ? "PROGRESSING" : "SUCCEEDED" }],
      }),
    );
  };
  const quiet = { sleep: async () => {}, log: () => {}, token: "t", minutes: 5 };
  const asked = [];
  const recording = async (url) => {
    asked.push(url);
    return fetcher(url);
  };
  polls = 0;
  assert.equal(await waitForRollout({ ...quiet, sha: "abc", fetcher: recording }), "SUCCEEDED");
  // The API returns lists unordered: newest builds first, the rollout by build.
  assert.ok(asked.some((url) => url.includes("orderBy=create_time%20desc")));
  assert.ok(asked.some((url) => url.includes(`filter=${encodeURIComponent(`build="${build}"`)}`)));
  polls = 0;
  assert.equal(await waitForRollout({ ...quiet, sha: "abc", fetcher }), "SUCCEEDED");

  const failed = async (url) =>
    new Response(
      JSON.stringify(
        url.includes("/builds")
          ? { builds: [{ name: build, state: "FAILED", source: { codebase: { hash: "abc" } } }] }
          : { rollouts: [] },
      ),
    );
  assert.equal(await waitForRollout({ ...quiet, sha: "abc", fetcher: failed }), "FAILED");
});

test("the hourly deploy rolls out main once: skips what's live, waits on a build, never rebuilds a failure", async () => {
  const site = (live, builds) => async (url) =>
    url.includes("/api/health")
      ? new Response(JSON.stringify({ status: "ok", sha: live }))
      : new Response(JSON.stringify({ builds }));
  const plan = (fetcher) =>
    planRollout({ base: "https://example.test", sha: "abc", token: "t", fetcher });
  const build = (hash, state) => ({ name: `b-${state}`, state, source: { codebase: { hash } } });

  assert.equal(await plan(site("abc", [])), "live");
  assert.equal(await plan(site("old", [build("old", "READY")])), "create");
  assert.equal(await plan(site("old", [build("abc", "BUILDING")])), "wait");
  assert.equal(await plan(site("old", [build("abc", "READY")])), "wait");
  assert.equal(await plan(site("old", [build("abc", "FAILED")])), "failed");
  // A retry after a failure is already building: wait on it.
  assert.equal(
    await plan(site("old", [build("abc", "BUILDING"), build("abc", "FAILED")])),
    "wait",
  );
  // An unreachable site still gets its rollout.
  const down = async (url) => {
    if (url.includes("/api/health")) throw new Error("ECONNRESET");
    return new Response(JSON.stringify({ builds: [] }));
  };
  assert.equal(await plan(down), "create");
});
