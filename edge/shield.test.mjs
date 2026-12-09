import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import shield, { edgeCacheKey, edgeTtl, EDGE_MAX_TTL_S, isSaveable, savedKey, SAVE_EVERY_MS } from "./shield.mjs";

const SITE = "https://buffaloprojects.com";

function memoryBucket() {
  const objects = new Map();
  return {
    objects,
    async head(key) {
      return objects.get(key) ?? null;
    },
    async get(key) {
      const object = objects.get(key);
      return object ? { ...object, body: new Blob([object.bytes]).stream() } : null;
    },
    async delete(key) {
      objects.delete(key);
    },
    async put(key, body, options) {
      objects.set(key, {
        bytes: new Uint8Array(body),
        httpMetadata: options.httpMetadata,
        customMetadata: options.customMetadata,
        uploaded: new Date(),
      });
    },
  };
}

function run(request, bucket) {
  const pending = [];
  const ctx = { waitUntil: (promise) => pending.push(promise) };
  return shield.fetch(request, { SAVED: bucket }, ctx).then(async (response) => {
    await Promise.all(pending);
    return response;
  });
}

function html(body, headers = {}) {
  return new Response(`<html><body>${body}</body></html>`, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", ...headers },
  });
}

let origin;
const realFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.fetch = async (request) => origin(request);
  // Workers' HTMLRewriter, reduced to the one call the shield makes.
  globalThis.HTMLRewriter = class {
    on(_selector, handlers) {
      this.handlers = handlers;
      return this;
    }
    transform(response) {
      const handlers = this.handlers;
      const body = new ReadableStream({
        async start(controller) {
          let inserted = "";
          handlers.element({ prepend: (content) => (inserted = content) });
          const text = (await response.text()).replace("<body>", `<body>${inserted}`);
          controller.enqueue(new TextEncoder().encode(text));
          controller.close();
        },
      });
      return new Response(body, { status: response.status, headers: response.headers });
    }
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  delete globalThis.HTMLRewriter;
  delete globalThis.caches;
});

/** Cloudflare's caches.default, reduced to match and put. */
function memoryCache() {
  const entries = new Map();
  globalThis.caches = {
    default: {
      entries,
      async match(key) {
        const entry = entries.get(key);
        return entry ? new Response(entry.bytes, { status: entry.status, headers: entry.headers }) : undefined;
      },
      async put(key, response) {
        entries.set(key, {
          bytes: new Uint8Array(await response.arrayBuffer()),
          status: response.status,
          headers: new Headers(response.headers),
        });
      },
    },
  };
  return entries;
}

test("a healthy public page passes through and is saved", async () => {
  const bucket = memoryBucket();
  origin = () => html("Jobs");
  const response = await run(new Request(`${SITE}/jobs?q=nurse`), bucket);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Jobs/);
  assert.ok(bucket.objects.has("/jobs?q=nurse"));
});

test("when the origin fails, the saved copy is served with a banner naming its age", async () => {
  const bucket = memoryBucket();
  origin = () => html("Jobs");
  await run(new Request(`${SITE}/jobs`), bucket);
  origin = () => new Response("Server Error", { status: 503 });
  const response = await run(new Request(`${SITE}/jobs`), bucket);
  assert.equal(response.status, 200);
  assert.ok(response.headers.get("x-buffalo-saved-at"));
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  assert.match(text, /saved copy from/);
  assert.match(text, /Jobs/);
});

test("a connection error also falls back, and JSON gets no banner", async () => {
  const bucket = memoryBucket();
  origin = () => new Response('{"jobs":[]}', { headers: { "content-type": "application/json" } });
  await run(new Request(`${SITE}/api/jobs?limit=1`), bucket);
  origin = () => {
    throw new TypeError("connection refused");
  };
  const response = await run(new Request(`${SITE}/api/jobs?limit=1`), bucket);
  assert.equal(await response.text(), '{"jobs":[]}');
  assert.ok(response.headers.get("x-buffalo-saved-at"));
});

test("with no saved copy, a failing origin's own response comes back", async () => {
  origin = () => new Response("Server Error", { status: 503 });
  const response = await run(new Request(`${SITE}/never-seen`), memoryBucket());
  assert.equal(response.status, 503);
});

test("with no saved copy and no origin, a plain down page answers", async () => {
  origin = () => {
    throw new TypeError("timeout");
  };
  const response = await run(new Request(`${SITE}/never-seen`), memoryBucket());
  assert.equal(response.status, 503);
  assert.match(await response.text(), /having trouble/);
});

test("a page is saved again only after SAVE_EVERY_MS", async () => {
  const bucket = memoryBucket();
  origin = () => html("first");
  await run(new Request(`${SITE}/events`), bucket);
  origin = () => html("second");
  await run(new Request(`${SITE}/events`), bucket);
  assert.match(new TextDecoder().decode(bucket.objects.get("/events").bytes), /first/);
  bucket.objects.get("/events").customMetadata.savedAt = String(Date.now() - SAVE_EVERY_MS - 1);
  await run(new Request(`${SITE}/events`), bucket);
  assert.match(new TextDecoder().decode(bucket.objects.get("/events").bytes), /second/);
});

test("nothing signed in or private is ever saved or served from a copy", () => {
  assert.equal(savedKey(new Request(`${SITE}/jobs`, { headers: { cookie: "session=1" } })), null);
  assert.equal(savedKey(new Request(`${SITE}/jobs`, { headers: { authorization: "Bearer x" } })), null);
  assert.equal(savedKey(new Request(`${SITE}/app`)), null);
  assert.equal(savedKey(new Request(`${SITE}/app/projects`)), null);
  assert.equal(savedKey(new Request(`${SITE}/api/agent/mcp`)), null);
  assert.equal(savedKey(new Request(`${SITE}/mcp`, { method: "POST", body: "{}" })), null);
  assert.equal(savedKey(new Request(`${SITE}/jobs`, { headers: { rsc: "1" } })), null);
  assert.equal(savedKey(new Request(`${SITE}/jobs?_rsc=abc`)), null);
  assert.equal(savedKey(new Request(`${SITE}/b/someone`)), null);
  assert.equal(savedKey(new Request(`${SITE}/b/someone/json`)), null);
  assert.equal(savedKey(new Request(`${SITE}/s/abc`)), null);
  assert.equal(savedKey(new Request(`${SITE}/api/builders`)), null);
  assert.equal(savedKey(new Request(`${SITE}/jobsearch`)), null);
  assert.equal(savedKey(new Request(`${SITE}/jobs/nurse-123`)), "/jobs/nurse-123");
  assert.equal(savedKey(new Request(`${SITE}/`)), "/");
  assert.equal(isSaveable(html("x", { "set-cookie": "a=b" })), false);
  assert.equal(isSaveable(html("x", { "cache-control": "private, max-age=0" })), false);
  assert.equal(isSaveable(new Response("x", { status: 404, headers: { "content-type": "text/html" } })), false);
  assert.equal(isSaveable(new Response("x", { headers: { "content-type": "image/png" } })), false);
});

test("a signed-in request never gets a saved copy, even when the origin is down", async () => {
  const bucket = memoryBucket();
  origin = () => html("public");
  await run(new Request(`${SITE}/jobs`), bucket);
  origin = () => new Response("down", { status: 503 });
  const response = await run(new Request(`${SITE}/jobs`, { headers: { cookie: "session=1" } }), bucket);
  assert.equal(response.status, 503);
});

test("a HEAD request never writes a copy", async () => {
  const bucket = memoryBucket();
  origin = () => new Response(null, { status: 200, headers: { "content-type": "text/html" } });
  await run(new Request(`${SITE}/jobs`, { method: "HEAD" }), bucket);
  assert.equal(bucket.objects.size, 0);
});

test("when the origin says a page is gone, its saved copy is deleted", async () => {
  const bucket = memoryBucket();
  origin = () => html("Org");
  await run(new Request(`${SITE}/organizations/acme`), bucket);
  assert.ok(bucket.objects.has("/organizations/acme"));
  origin = () => new Response("Not found", { status: 404, headers: { "content-type": "text/html" } });
  await run(new Request(`${SITE}/organizations/acme`), bucket);
  assert.equal(bucket.objects.has("/organizations/acme"), false);
  origin = () => new Response("down", { status: 503 });
  const response = await run(new Request(`${SITE}/organizations/acme`), bucket);
  assert.equal(response.status, 503);
});

test("a shareable public page is answered from the edge until it expires", async () => {
  const entries = memoryCache();
  let calls = 0;
  origin = () => {
    calls += 1;
    return html("Jobs", { "cache-control": "s-maxage=3600, stale-while-revalidate=31532400" });
  };
  const first = await run(new Request(`${SITE}/jobs`, { headers: { cookie: "_ga=GA1.1.1" } }), memoryBucket());
  assert.match(await first.text(), /Jobs/);
  const stored = entries.get(`${SITE}/jobs`);
  assert.equal(stored.headers.get("cache-control"), "public, s-maxage=3600");
  const second = await run(new Request(`${SITE}/jobs`), memoryBucket());
  assert.equal(calls, 1);
  assert.match(await second.text(), /Jobs/);
  // The visitor sees the origin's header, never the edge's.
  assert.equal(second.headers.get("cache-control"), "s-maxage=3600, stale-while-revalidate=31532400");
  assert.equal(second.headers.has("x-buffalo-origin-cache-control"), false);
});

test("signed-in, navigation-data and non-public requests always reach the origin", () => {
  const get = (path, headers = {}) => new Request(`${SITE}${path}`, { headers });
  assert.equal(edgeCacheKey(get("/jobs", { cookie: "_ga=1; __session=abc" })), null);
  assert.equal(edgeCacheKey(get("/jobs", { cookie: "buffalo-auth=1" })), null);
  assert.equal(edgeCacheKey(get("/jobs", { authorization: "Bearer x" })), null);
  assert.equal(edgeCacheKey(get("/jobs", { rsc: "1" })), null);
  assert.equal(edgeCacheKey(get("/jobs?_rsc=abc")), null);
  assert.equal(edgeCacheKey(get("/b/someone")), null);
  assert.equal(edgeCacheKey(get("/app")), null);
  assert.equal(edgeCacheKey(new Request(`${SITE}/mcp`, { method: "POST", body: "{}" })), null);
  assert.equal(edgeCacheKey(get("/jobs?q=nurse")), `${SITE}/jobs?q=nurse`);
  // Build assets are content-hashed: a signed-in cookie changes nothing.
  assert.equal(
    edgeCacheKey(get("/_next/static/chunks/a-1.js?v=2", { cookie: "__session=abc" })),
    `${SITE}/_next/static/chunks/a-1.js`,
  );
});

test("the edge keeps only what the origin marks shareable, at most an hour", () => {
  const ok = (cacheControl, headers = {}) =>
    edgeTtl(new Response("x", { status: 200, headers: { "cache-control": cacheControl, ...headers } }));
  assert.equal(ok("s-maxage=600"), 600);
  assert.equal(ok("s-maxage=31536000"), EDGE_MAX_TTL_S);
  assert.equal(ok("public, max-age=31536000, immutable"), 31536000);
  assert.equal(ok("private, no-cache, no-store, max-age=0, must-revalidate"), 0);
  assert.equal(ok("public, max-age=0, must-revalidate"), 0);
  assert.equal(ok("s-maxage=600", { "set-cookie": "a=b" }), 0);
  assert.equal(edgeTtl(new Response("x", { status: 200 })), 0);
  assert.equal(edgeTtl(new Response("x", { status: 404, headers: { "cache-control": "s-maxage=600" } })), 0);
});

test("a private page is never kept at the edge", async () => {
  const entries = memoryCache();
  origin = () => html("Tonight", { "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate" });
  await run(new Request(`${SITE}/tonight`), memoryBucket());
  assert.equal(entries.size, 0);
});
