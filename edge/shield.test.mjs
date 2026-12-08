import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import shield, { isSaveable, savedKey, SAVE_EVERY_MS } from "./shield.mjs";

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
});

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
