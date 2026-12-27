import {
  createServer,
  request,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { createGunzip, gunzipSync } from "node:zlib";

import {
  NodeNextRequest,
  NodeNextResponse,
} from "next/dist/server/base-http/node";
import { sendResponse } from "next/dist/server/send-response";
import { matchHas } from "next/dist/shared/lib/router/utils/prepare-destination";
import { afterEach, describe, expect, it, vi } from "vitest";

import nextConfig from "../next.config.mjs";
import { GET as history } from "./(public)/data/jobs/history.csv/route";
import { GET as jobsCsv } from "./(public)/data/jobs/jobs.csv/route";
import { GET as fundingJson } from "./(public)/funding/feed.json/route";
import { GET as fundingXml } from "./(public)/funding/feed.xml/route";
import { GET as calendar } from "./(utilities)/events/calendar.ics/route";
import { GET as eventsJson } from "./(utilities)/events/feed.json/route";
import { GET as eventsXml } from "./(utilities)/events/feed.xml/route";
import { GET as events } from "./api/events/route";
import { GET as neighborhoods } from "./api/map/neighborhoods/route";
import { GET as sources } from "./api/jobs/sources/route";
import { GET as jobs } from "./api/jobs/route";
import { GET as wholeBuffalo } from "./api/whole/buffalo/route";
import { GET as llms } from "./llms.txt/route";

import gzippedPaths from "@/lib/http/gzippedPaths.json";

// The paths in gzippedPaths.json are gzipped because next.config.mjs sends
// their Content-Type before Next does. This runs Next's own matcher, gzip step
// and response writer over the real config and handlers, so it fails if an
// upgrade makes the config line do nothing, if a handler's type stops matching
// the list, or if Next starts compressing answers that are not on it.
const load = createRequire(import.meta.url);
type Middleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) => void;
// SAFETY: Next ships this bundle untyped; it is the Express middleware factory.
const compress = (load("next/dist/compiled/compression") as () => Middleware)();

type Handler = (request: Request) => Response | Promise<Response>;
const handlers = new Map<string, Handler>([
  // Next writes app/sitemap.ts itself, always as this type.
  [
    "/sitemap.xml",
    () =>
      new Response("<urlset/>".repeat(300), {
        headers: { "Content-Type": "application/xml" },
      }),
  ],
  ["/llms.txt", llms],
  ["/data/jobs/jobs.csv", jobsCsv],
  ["/data/jobs/history.csv", history],
  ["/events/calendar.ics", calendar],
  ["/events/feed.json", eventsJson],
  ["/events/feed.xml", eventsXml],
  ["/funding/feed.json", fundingJson],
  ["/funding/feed.xml", fundingXml],
  ["/api/jobs", jobs],
  ["/api/jobs/sources", sources],
  ["/api/events", events],
  ["/api/map/neighborhoods", neighborhoods],
  ["/api/whole/buffalo", wholeBuffalo],
]);

const rules = (await nextConfig.headers?.()) ?? [];

/** The config's Content-Type for this request, as Next's router picks it. */
function configuredType(req: IncomingMessage): string | undefined {
  const url = new URL(req.url ?? "/", "http://localhost");
  const query = Object.fromEntries(url.searchParams);
  return rules
    .filter(
      (rule) =>
        rule.source === url.pathname &&
        matchHas(req, query, rule.has, rule.missing),
    )
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === "Content-Type")?.value;
}

let server: Server | undefined;
afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function serve(answer: Handler): Promise<number> {
  server = createServer((req, res) => {
    compress(req, res, () => undefined);
    const type = configuredType(req);
    if (type) {
      res.setHeader("Content-Type", type);
    }
    void Promise.resolve(
      answer(new Request(`http://localhost${req.url}`)),
    ).then((response) =>
      sendResponse(
        new NodeNextRequest(req),
        new NodeNextResponse(res),
        response,
      ),
    );
  });
  await new Promise<void>((done) => server?.listen(0, "127.0.0.1", done));
  // SAFETY: a server listening on a TCP port has an AddressInfo address.
  return (server.address() as AddressInfo).port;
}

function open(
  port: number,
  path: string,
  headers: Record<string, string> = { "accept-encoding": "br, gzip" },
  method = "GET",
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    request({ host: "127.0.0.1", port, path, method, headers }, resolve)
      .on("error", reject)
      .end();
  });
}

async function bodyOf(res: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of res) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

const text = "Buffalo ".repeat(500);
const reply = (type: string, init: ResponseInit = {}) =>
  new Response(text, { ...init, headers: { "content-type": type } });

describe("gzipped paths", () => {
  it("covers exactly the listed paths", () => {
    expect([...handlers.keys()]).toEqual(gzippedPaths.map(({ path }) => path));
    expect(
      rules
        .filter((rule) => rule.headers.some((h) => h.key === "Content-Type"))
        .map((rule) => rule.source),
    ).toEqual(gzippedPaths.map(({ path }) => path));
  });

  it.each(gzippedPaths)(
    "$path is gzipped with the handler's own type",
    async ({ path, type }) => {
      vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
      vi.stubEnv("WHOLE_APP_OPEN", "1");
      const handler = handlers.get(path);
      const answer = await handler?.(new Request(`http://localhost${path}`));
      expect(answer?.status).toBe(200);
      expect(answer?.headers.get("content-type")).toBe(type);
      const body = await answer?.text();

      const port = await serve(
        () =>
          new Response(body, {
            status: answer?.status,
            headers: answer?.headers,
          }),
      );
      const zipped = await open(port, path);
      expect(zipped.headers["content-encoding"]).toBe("gzip");
      expect(zipped.headers["content-type"]).toBe(type);
      expect(zipped.headers["cache-control"]).toBe(
        answer?.headers.get("cache-control") ?? undefined,
      );
      expect(zipped.headers.vary).toContain("Accept-Encoding");
      expect(gunzipSync(await bodyOf(zipped)).toString()).toBe(body);

      const plain = await open(port, path, {});
      expect(plain.headers["content-encoding"]).toBeUndefined();
      expect(plain.headers.vary).toContain("Accept-Encoding");
      expect((await bodyOf(plain)).toString()).toBe(body);
    },
  );

  it("sends the new app's rows whole, once, and only while its gate is open", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    vi.stubEnv("WHOLE_APP_OPEN", "1");
    const port = await serve(async (request) => {
      // The stand-in server above passes on the address only.
      const etag = new URL(request.url).searchParams.get("has");
      return wholeBuffalo(
        new Request(request.url, {
          headers: etag ? { "If-None-Match": etag } : {},
        }),
      );
    });
    const first = await open(port, "/api/whole/buffalo");
    expect(first.headers["content-encoding"]).toBe("gzip");
    expect(
      JSON.parse(gunzipSync(await bodyOf(first)).toString()),
    ).toHaveProperty("jobs");
    const { etag } = first.headers;
    const again = `/api/whole/buffalo?has=${encodeURIComponent(etag ?? "")}`;
    const same = await open(port, again);
    expect(same.statusCode).toBe(304);
    expect(await bodyOf(same)).toHaveLength(0);
    vi.stubEnv("WHOLE_APP_OPEN", "");
    const closed = await open(port, again);
    expect(closed.statusCode).toBe(404);
    expect(closed.headers["cache-control"]).toBe("private, no-store");
  });

  it("keeps an API error's type and status", async () => {
    const port = await serve(jobs);
    const res = await open(port, "/api/jobs?limit=nope");
    expect(res.statusCode).toBe(400);
    expect(res.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(gunzipSync(await bodyOf(res)).toString())).toHaveProperty(
      "error",
    );
  });

  it.each([
    "/events/feed.json?topic=nope",
    "/events/calendar.ics?holiday=nope",
  ])("%s stays a plain-text 404", async (path) => {
    const port = await serve(path.includes("feed") ? eventsJson : calendar);
    const res = await open(port, path);
    expect(res.statusCode).toBe(404);
    expect(res.headers["content-type"]).toBe("text/plain; charset=utf-8");
    expect(res.headers["content-encoding"]).toBeUndefined();
  });

  it("sends HEAD and 304 with no body or encoding", async () => {
    const gzip = { "accept-encoding": "gzip" };
    const head = await open(
      await serve(() => reply("application/xml")),
      "/sitemap.xml",
      gzip,
      "HEAD",
    );
    expect(head.headers["content-encoding"]).toBeUndefined();
    expect(await bodyOf(head)).toHaveLength(0);
    server?.close();

    const port = await serve(
      () => new Response(null, { status: 304, headers: { etag: '"a"' } }),
    );
    const unchanged = await open(port, "/sitemap.xml", gzip);
    expect(unchanged.statusCode).toBe(304);
    expect(unchanged.headers.etag).toBe('"a"');
    expect(await bodyOf(unchanged)).toHaveLength(0);
  });

  it("sends each chunk of a listed answer as it is written", async () => {
    let body: ReadableStreamDefaultController<Uint8Array> | undefined;
    const send = (line: string) =>
      body?.enqueue(new TextEncoder().encode(line));
    const port = await serve(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              body = controller;
              send("one\n");
            },
          }),
          { headers: { "content-type": "text/csv; charset=utf-8" } },
        ),
    );
    const res = await open(port, "/data/jobs/jobs.csv");
    const lines = res.pipe(createGunzip())[Symbol.asyncIterator]();
    // Each read has to finish while the answer is still open.
    expect(String((await lines.next()).value)).toBe("one\n");
    send("two\n");
    expect(String((await lines.next()).value)).toBe("two\n");
    body?.close();
    expect((await lines.next()).done).toBe(true);
  });
});

describe("every other route is untouched", () => {
  it.each([
    ["/mcp", "application/json"],
    ["/mcp", "text/event-stream"],
    ["/api/agent/mcp", "application/json"],
    ["/api/projects", "application/json"],
    ["/api/builder/api-key", "application/json"],
    ["/api/share-links/token/open", "application/json"],
    ["/api/auth/github", "text/html"],
    ["/api/jobs/reports", "application/json"],
    ["/events/x/opengraph-image", "image/png"],
  ])("%s as %s", async (path, type) => {
    const port = await serve(() => reply(type));
    const res = await open(port, path);
    expect(res.headers["content-type"]).toBe(type);
    expect(res.headers["content-encoding"]).toBeUndefined();
    expect(res.headers.vary).toBeUndefined();
    expect((await bodyOf(res)).toString()).toBe(text);
  });
});
