import assert from "node:assert/strict";
import { test } from "node:test";
import { createRollout, holdSeconds, planRollout, runSmoke, waitForRollout, waitForSha } from "./verify-live.mjs";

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

test("a merge waits out the hour since the last build, then goes; nothing to roll out never waits", async () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const site = (live, builds) => async (url) =>
    url.includes("/api/health")
      ? new Response(JSON.stringify({ status: "ok", sha: live }))
      : new Response(JSON.stringify({ builds }));
  const hold = (fetcher) =>
    holdSeconds({ base: "https://example.test", sha: "abc", token: "t", fetcher, now });
  const build = (hash, createTime) => ({
    name: `b-${hash}`,
    state: "READY",
    createTime,
    source: { codebase: { hash } },
  });

  // Already live, or a build of it exists: nothing to hold.
  assert.equal(await hold(site("abc", [])), 0);
  assert.equal(await hold(site("old", [build("abc", "2026-12-15T11:50:00Z")])), 0);
  // The last build (a merge or the daily refresh) was 20 minutes ago: 40 to go.
  assert.equal(
    await hold(
      site("old", [build("old", "2026-12-15T09:00:00Z"), build("ref", "2026-12-15T11:40:00Z")]),
    ),
    40 * 60,
  );
  // An hour or more since the last build, or none at all: go now.
  assert.equal(await hold(site("old", [build("old", "2026-12-15T10:59:00Z")])), 0);
  assert.equal(await hold(site("old", [])), 0);
  // A build list the API refuses fails loudly rather than rolling out blind.
  const refused = async (url) =>
    url.includes("/api/health")
      ? new Response(JSON.stringify({ sha: "old" }))
      : new Response("no", { status: 403 });
  await assert.rejects(hold(refused), /answered 403/u);
});

test("starts a build of the commit, then a rollout of that build, with an id App Hosting accepts", async () => {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return new Response("{}");
  };
  const sha = "8a3f33b16b84aeb0655292e4c5d825150b3a3cdb";
  const build = await createRollout({ sha, token: "t", fetcher, now: new Date("2026-12-11T13:00:00Z") });
  const id = build.split("/").at(-1);
  assert.match(id, /^[a-z][a-z0-9-]{2,29}$/u);
  assert.ok(calls[0].url.endsWith(`/builds?buildId=${id}`));
  assert.deepEqual(calls[0].body, { source: { codebase: { commit: sha } } });
  assert.ok(calls[1].url.endsWith(`/rollouts?rolloutId=${id}`));
  assert.deepEqual(calls[1].body, { build });
  assert.ok(build.startsWith("projects/buffalo-projects-4ca32/locations/us-central1/backends/web/builds/"));

  const refused = async () => new Response("no", { status: 403 });
  await assert.rejects(createRollout({ sha, token: "t", fetcher: refused }), /answered 403/u);

  // The new build isn't visible to the rollout yet: retried, then created.
  let rolloutTries = 0;
  const lagging = async (url) => {
    if (url.includes("/rollouts?")) {
      rolloutTries += 1;
      if (rolloutTries < 3) return new Response("build not found", { status: 400 });
    }
    return new Response("{}");
  };
  const quick = { token: "t", sleep: async () => {} };
  await createRollout({ ...quick, sha, fetcher: lagging });
  assert.equal(rolloutTries, 3);

  // It stays invisible: gives up after the bounded retries.
  rolloutTries = 0;
  const never = async (url) => {
    if (url.includes("/rollouts?")) {
      rolloutTries += 1;
      return new Response("build not found", { status: 400 });
    }
    return new Response("{}");
  };
  await assert.rejects(createRollout({ ...quick, sha, fetcher: never }), /answered 400/u);
  assert.equal(rolloutTries, 6);
});
