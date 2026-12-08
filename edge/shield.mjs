// The edge shield: a Cloudflare Worker in front of App Hosting that keeps the
// public site readable when Google is down (billing, a bad rollout, a region).
//
// Every request passes straight through to the origin. A public GET that comes
// back 200 is copied into R2 at most once per SAVE_EVERY_MS. When the origin
// fails (5xx, timeout, connection error), the last saved copy is served
// instead: HTML with a banner that says it is a saved copy and from when, JSON
// and assets with an x-buffalo-saved-at header. Nothing private is ever saved:
// only paths in PUBLIC_PREFIXES/PUBLIC_FILES are copied; requests with a
// cookie or authorization header and responses that set a cookie or say
// private/no-store pass through untouched. A 404/410/403 deletes the copy.
//
// Fits the Workers free plan: no CPU work on the happy path beyond one R2 head,
// and at most one R2 write per page per SAVE_EVERY_MS. Deploy and the
// one-time setup are in docs/operations.md#edge-shield.

export const SAVE_EVERY_MS = 6 * 60 * 60 * 1000;
export const ORIGIN_TIMEOUT_MS = 20_000;
const MAX_SAVED_BYTES = 10 * 1024 * 1024;

// Only source-backed public pages are ever saved: jobs, events, organizations
// and the static site. Owner-controlled pages (builders, projects, share
// links, anything an owner can withdraw) are never copied, so a withdrawal or
// deletion can't be undone by a saved copy.
export const PUBLIC_PREFIXES = [
  "/jobs",
  "/events",
  "/field",
  "/organizations",
  "/tuesdays",
  "/tonight",
  "/new-this-week",
  "/funding",
  "/reports",
  "/data",
  "/guides",
  "/methodology",
  "/about",
  "/vision",
  "/legal",
  "/developers",
  "/api/jobs",
  "/api/events",
  "/_next/static",
  "/fonts",
  "/places",
  "/marks",
];
const PUBLIC_FILES = new Set([
  "/",
  "/llms.txt",
  "/agents.md",
  "/robots.txt",
  "/sitemap.xml",
  "/favicon.ico",
  "/install.webmanifest",
]);

const SAVED_TYPES = [
  "text/html",
  "application/json",
  "application/ld+json",
  "application/xml",
  "text/xml",
  "text/plain",
  "text/css",
  "text/javascript",
  "application/javascript",
  "image/svg+xml",
  "font/",
  "application/manifest+json",
];

/** The R2 key for a request, or null when this request must never be saved or served from a copy. */
export function savedKey(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (request.headers.has("cookie") || request.headers.has("authorization")) return null;
  // App Router flight data shares the page URL; a failed client navigation
  // falls back to a full page load, which the saved HTML answers.
  if (request.headers.has("rsc") || request.headers.has("next-router-prefetch")) return null;
  const url = new URL(request.url);
  if (url.searchParams.has("_rsc")) return null;
  const path = url.pathname;
  const isPublic =
    PUBLIC_FILES.has(path) || PUBLIC_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  return isPublic ? `${path}${url.search}` : null;
}

/** Whether an origin response may be kept as the public saved copy. */
export function isSaveable(response) {
  if (response.status !== 200) return false;
  if (response.headers.has("set-cookie")) return false;
  const cacheControl = (response.headers.get("cache-control") ?? "").toLowerCase();
  if (cacheControl.includes("private") || cacheControl.includes("no-store")) return false;
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  if (!SAVED_TYPES.some((saved) => type.startsWith(saved))) return false;
  const length = Number(response.headers.get("content-length") ?? 0);
  return length <= MAX_SAVED_BYTES;
}

/** Whether the origin's answer means "use the saved copy instead". */
/** Whether the origin says the page is gone, so its saved copy must go too. */
export function originRemoved(response) {
  return response.status === 404 || response.status === 410 || response.status === 403;
}

export function originFailed(response) {
  return response.status >= 500;
}

function formatSavedAt(savedAt) {
  return new Date(savedAt).toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function bannerHtml(savedAt) {
  return (
    '<div role="status" style="position:sticky;top:0;z-index:2147483647;' +
    "padding:10px 16px;background:#1f2937;color:#f9fafb;font:14px/1.4 system-ui,sans-serif;" +
    'text-align:center">' +
    `Buffalo Projects is having trouble right now. This is a saved copy from ${formatSavedAt(savedAt)} ET; ` +
    "listings may have changed since.</div>"
  );
}

async function fromOrigin(request) {
  try {
    return await fetch(request, { signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS) });
  } catch {
    return null;
  }
}

async function save(bucket, key, response) {
  const existing = await bucket.head(key);
  const savedAt = Number(existing?.customMetadata?.savedAt ?? 0);
  // Build assets are content-hashed: one copy is forever.
  if (existing && (key.startsWith("/_next/static/") || Date.now() - savedAt < SAVE_EVERY_MS)) return;
  const body = await response.arrayBuffer();
  if (body.byteLength > MAX_SAVED_BYTES) return;
  await bucket.put(key, body, {
    httpMetadata: { contentType: response.headers.get("content-type") ?? "application/octet-stream" },
    customMetadata: { savedAt: String(Date.now()), status: "200" },
  });
}

async function savedCopy(bucket, key, request) {
  const object = await bucket.get(key);
  if (!object) return null;
  const savedAt = Number(object.customMetadata?.savedAt ?? object.uploaded.getTime());
  const contentType = object.httpMetadata?.contentType ?? "application/octet-stream";
  const headers = new Headers({
    "content-type": contentType,
    "cache-control": "no-store",
    "x-buffalo-saved-at": new Date(savedAt).toISOString(),
  });
  const response = new Response(request.method === "HEAD" ? null : object.body, { status: 200, headers });
  if (!contentType.startsWith("text/html") || request.method === "HEAD") return response;
  const banner = bannerHtml(savedAt);
  return new HTMLRewriter()
    .on("body", { element: (body) => body.prepend(banner, { html: true }) })
    .transform(response);
}

const DOWN_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Buffalo Projects</title></head><body style="margin:0;display:grid;place-items:center;min-height:100vh;font:16px/1.5 system-ui,sans-serif;background:#f9fafb;color:#111827"><main style="max-width:32rem;padding:24px"><h1 style="font-size:1.5rem">Buffalo Projects is having trouble right now.</h1><p>We don't have a saved copy of this page. Try the <a href="/">home page</a>, or check back in a few minutes.</p></main></body></html>`;

export default {
  async fetch(request, env, ctx) {
    const key = savedKey(request);
    const response = await fromOrigin(request);
    if (response && !originFailed(response)) {
      // HEAD has no body to save; only a GET writes a copy.
      if (key && request.method === "GET" && isSaveable(response)) {
        ctx.waitUntil(save(env.SAVED, key, response.clone()).catch(() => {}));
      } else if (key && originRemoved(response)) {
        ctx.waitUntil(env.SAVED.delete(key).catch(() => {}));
      }
      return response;
    }
    if (key) {
      const copy = await savedCopy(env.SAVED, key, request).catch(() => null);
      if (copy) return copy;
    }
    if (response) return response;
    return new Response(DOWN_PAGE, {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8", "retry-after": "60", "cache-control": "no-store" },
    });
  },
};
