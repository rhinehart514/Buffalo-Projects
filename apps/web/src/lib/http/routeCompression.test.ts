import { createServer, request, type IncomingHttpHeaders } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { createGunzip, gunzipSync } from "node:zlib";

import * as nodeHttp from "next/dist/server/base-http/node";
import { sendResponse } from "next/dist/server/send-response";
import { afterEach, describe, expect, it } from "vitest";

// Next 16.4.5 stores a route handler's Content-Type as a one-item array, and
// the gzip step it ships only reads strings. Pages were compressed; every
// feed, CSV, calendar, API and MCP answer went out at full size (the sitemap
// was 1.2 MB). patches/next@16.4.5.patch keeps the type a string. This runs
// Next's own gzip step and response writer together, so if an upgrade drops
// the patch it fails: move the patch to the new version, or delete it and
// keep this test if Next compresses route handlers by itself.
const load = createRequire(import.meta.url);

type Middleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) => void;
// SAFETY: Next ships this bundle untyped; it is the Express middleware factory.
const compress = (load("next/dist/compiled/compression") as () => Middleware)();

type NodeHttp = Pick<typeof nodeHttp, "NodeNextRequest" | "NodeNextResponse">;
// The build bundles the ESM copy into each route; Node loads the other.
const copies: [string, () => Promise<NodeHttp>][] = [
  ["dist/server", () => Promise.resolve(nodeHttp)],
  [
    "dist/esm/server",
    async () => {
      const file = load.resolve("next/dist/esm/server/base-http/node.js");
      // SAFETY: the same source as dist/server, compiled to ESM without types.
      return (await import(/* @vite-ignore */ file)) as NodeHttp;
    },
  ],
];

let server: Server | undefined;
afterEach(() => {
  server?.closeAllConnections();
  server?.close();
});

async function serve(http: NodeHttp, answer: () => Response): Promise<number> {
  server = createServer((req, res) => {
    compress(req, res, () => undefined);
    void sendResponse(
      new http.NodeNextRequest(req),
      new http.NodeNextResponse(res),
      answer(),
    );
  });
  await new Promise<void>((done) => server?.listen(0, "127.0.0.1", done));
  return (server.address() as AddressInfo).port;
}

function open(
  port: number,
  headers: Record<string, string>,
  method = "GET",
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    request({ host: "127.0.0.1", port, method, headers }, resolve)
      .on("error", reject)
      .end();
  });
}

async function read(
  port: number,
  headers: Record<string, string>,
  method?: string,
): Promise<{ status?: number; headers: IncomingHttpHeaders; body: Buffer }> {
  const res = await open(port, headers, method);
  const chunks: Buffer[] = [];
  for await (const chunk of res) {
    chunks.push(chunk as Buffer);
  }
  return {
    status: res.statusCode,
    headers: res.headers,
    body: Buffer.concat(chunks),
  };
}

const GZIP = { "accept-encoding": "gzip" };
const jobs = JSON.stringify(
  Array.from({ length: 200 }, (_, id) => ({ id, city: "Buffalo" })),
);

describe.each(copies)("route handler responses through %s", (_, http) => {
  it("gzips JSON and tells caches it varies", async () => {
    const port = await serve(
      await http(),
      () =>
        new Response(jobs, {
          headers: { "content-type": "application/json", vary: "Accept" },
        }),
    );
    const zipped = await read(port, GZIP);
    expect(zipped.headers["content-encoding"]).toBe("gzip");
    expect(zipped.headers["content-type"]).toBe("application/json");
    expect(zipped.headers.vary).toBe("Accept, Accept-Encoding");
    expect(zipped.body.length).toBeLessThan(jobs.length / 5);
    expect(gunzipSync(zipped.body).toString()).toBe(jobs);

    const plain = await read(port, {});
    expect(plain.headers["content-encoding"]).toBeUndefined();
    expect(plain.headers.vary).toBe("Accept, Accept-Encoding");
    expect(plain.body.toString()).toBe(jobs);

    const head = await read(port, GZIP, "HEAD");
    expect(head.headers["content-encoding"]).toBeUndefined();
    expect(head.body).toHaveLength(0);
  });

  it("leaves images and empty 304s alone", async () => {
    const image = Buffer.alloc(4096, 7);
    const port = await serve(
      await http(),
      () => new Response(image, { headers: { "content-type": "image/png" } }),
    );
    const png = await read(port, GZIP);
    expect(png.headers["content-encoding"]).toBeUndefined();
    expect(png.body.equals(image)).toBe(true);
    server?.close();

    const cached = await serve(
      await http(),
      () => new Response(null, { status: 304, headers: { etag: '"a"' } }),
    );
    const unchanged = await read(cached, GZIP);
    expect(unchanged.status).toBe(304);
    expect(unchanged.headers["content-encoding"]).toBeUndefined();
    expect(unchanged.headers.etag).toBe('"a"');
    expect(unchanged.body).toHaveLength(0);
  });

  it("sends each streamed event as it happens", async () => {
    let events: ReadableStreamDefaultController<Uint8Array> | undefined;
    const send = (text: string) =>
      events?.enqueue(new TextEncoder().encode(text));
    const port = await serve(
      await http(),
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              events = controller;
              send("data: 1\n\n");
            },
          }),
          { headers: { "content-type": "text/event-stream" } },
        ),
    );
    const res = await open(port, GZIP);
    expect(res.headers["content-encoding"]).toBe("gzip");
    const lines = res.pipe(createGunzip())[Symbol.asyncIterator]();
    // Each read has to finish while the stream is still open.
    expect(String((await lines.next()).value)).toBe("data: 1\n\n");
    send("data: 2\n\n");
    expect(String((await lines.next()).value)).toBe("data: 2\n\n");
    events?.close();
    expect((await lines.next()).done).toBe(true);
  });
});
