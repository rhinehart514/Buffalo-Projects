// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { resolvePublicAddresses } from "@/lib/http/publicFetch";
import {
  acquireSource,
  DISCOVERY_USER_AGENT,
  type AcquisitionOptions,
} from "./acquire";
const dns = vi.fn<typeof resolvePublicAddresses>();

function response(
  body: string,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(body, { status, headers });
}
function transport(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  return vi.fn<typeof fetch>(async (url, init) => handler(String(url), init));
}

function acquireTestSource(url: string, options: AcquisitionOptions = {}) {
  return acquireSource(url, { ...options, resolveAddresses: dns });
}

beforeEach(() => {
  dns.mockReset();
  dns.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
});

describe("regional source acquisition", () => {
  it("applies existing robots policy, conditional headers and complete accounting", async () => {
    const fetchImpl = transport((url, init) => {
      if (url.endsWith("/robots.txt")) {
        return response("User-agent: *\nDisallow: /secret\n");
      }
      expect(new Headers(init?.headers).get("user-agent")).toBe(
        DISCOVERY_USER_AGENT,
      );
      expect(new Headers(init?.headers).get("if-none-match")).toBe('"old"');
      expect(init?.redirect).toBe("manual");
      return response('{"id":1}', 200, {
        "content-type": "application/json",
        etag: '"new"',
      });
    });
    const result = await acquireTestSource("https://publisher.example/feed", {
      fetchImpl,
      etag: '"old"',
    });
    expect(result).toMatchObject({
      status: "ok",
      body: '{"id":1}',
      etag: '"new"',
      contentType: "application/json",
      requests: 2,
    });
    expect(result.bytes).toBe(
      Buffer.byteLength("User-agent: *\nDisallow: /secret\n") + 8,
    );
  });

  it("returns not-modified without creating a new observation body", async () => {
    const fetchImpl = transport((url) =>
      url.endsWith("robots.txt")
        ? response("", 404)
        : new Response(null, { status: 304 }),
    );
    const result = await acquireTestSource("https://publisher.example/feed", {
      fetchImpl,
    });
    expect(result.status).toBe("not-modified");
    expect(result.body).toBeUndefined();
  });

  it("never requests disallowed paths, including redirected paths", async () => {
    const fetchImpl = transport((url) => {
      if (url.endsWith("robots.txt")) {
        return response("User-agent: *\nDisallow: /secret");
      }
      if (url.endsWith("/feed")) {
        return response("", 302, { location: "/secret" });
      }
      throw new Error("Must not fetch secret");
    });
    expect(
      await acquireTestSource("https://publisher.example/feed", { fetchImpl }),
    ).toMatchObject({
      status: "blocked",
      reason: "robots_disallowed",
      requests: 2,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it.each([
    "http://127.1/data",
    "http://[::1]/",
    "http://169.254.169.254/",
    "file:///etc/passwd",
    "https://user:pass@publisher.example/feed",
    "http://publisher.example:8080/",
  ])("blocks unsafe target %s before any request", async (url) => {
    const fetchImpl = transport(() => response("never"));
    expect(await acquireTestSource(url, { fetchImpl })).toMatchObject({
      status: "blocked",
      requests: 0,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("blocks mixed public/private DNS before any request", async () => {
    dns.mockResolvedValue([
      { address: "93.184.216.34", family: 4 },
      { address: "10.0.0.1", family: 4 },
    ]);
    const fetchImpl = transport(() => response("never"));
    expect(
      (await acquireTestSource("https://publisher.example/feed", { fetchImpl }))
        .status,
    ).toBe("blocked");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("does not follow a source redirect into private infrastructure", async () => {
    const fetchImpl = transport((url) =>
      url.endsWith("robots.txt")
        ? response("", 404)
        : response("", 302, { location: "http://127.0.0.1/admin" }),
    );
    expect(
      await acquireTestSource("https://publisher.example/feed", { fetchImpl }),
    ).toMatchObject({ status: "blocked", requests: 2 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("does not follow a robots redirect into private infrastructure", async () => {
    const fetchImpl = transport(() =>
      response("", 302, {
        location: "http://169.254.169.254/latest/meta-data",
      }),
    );
    expect(
      await acquireTestSource("https://publisher.example/feed", { fetchImpl }),
    ).toMatchObject({
      status: "blocked",
      reason: "robots_unavailable",
      requests: 2,
    });
    expect(
      fetchImpl.mock.calls.every(([url]) =>
        String(url).endsWith("/robots.txt"),
      ),
    ).toBe(true);
  });

  it("checks robots on a different redirect origin and strips conditional headers", async () => {
    const fetchImpl = transport((url, init) => {
      if (url.endsWith("robots.txt")) {
        return response("", 404);
      }
      if (url.startsWith("https://first.example/")) {
        return response("", 302, { location: "https://second.example/feed" });
      }
      expect(new Headers(init?.headers).has("if-none-match")).toBe(false);
      return response("hello");
    });
    expect(
      await acquireTestSource("https://first.example/feed", {
        fetchImpl,
        etag: '"first"',
      }),
    ).toMatchObject({
      status: "ok",
      url: "https://second.example/feed",
      requests: 4,
    });
  });

  it("rejects over-limit and failed streams without exposing partial text", async () => {
    const fetchImpl = transport((url) =>
      url.endsWith("robots.txt") ? response("", 404) : response("oversized"),
    );
    const result = await acquireTestSource("https://publisher.example/feed", {
      fetchImpl,
      maxBytes: 3,
    });
    expect(result).toMatchObject({ status: "failed", bytes: 9 });
    expect(result.body).toBeUndefined();
    const failedStream = transport((url) =>
      url.endsWith("robots.txt")
        ? response("", 404)
        : new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new TextEncoder().encode("partial"));
                controller.error(new Error("connection reset"));
              },
            }),
          ),
    );
    const failed = await acquireTestSource("https://publisher.example/feed", {
      fetchImpl: failedStream,
    });
    expect(failed.status).toBe("failed");
    expect(failed.body).toBeUndefined();
  });

  it("treats unreachable robots as unavailable rather than an empty inventory", async () => {
    const fetchImpl = transport(() => response("maintenance", 503));
    const result = await acquireTestSource("https://publisher.example/feed", {
      fetchImpl,
    });
    expect(result).toMatchObject({
      status: "blocked",
      reason: "robots_unavailable",
      requests: 2,
    });
    expect(result.body).toBeUndefined();
  });

  it("counts failed HTTP attempts and bounds the whole acquisition deadline", async () => {
    const fetchImpl = transport((url) =>
      url.endsWith("robots.txt")
        ? response("", 404)
        : new Promise<Response>(() => {}),
    );
    const result = await acquireTestSource("https://publisher.example/feed", {
      fetchImpl,
      timeoutMs: 20,
    });
    expect(result).toMatchObject({
      status: "failed",
      requests: 2,
      reason: "Acquisition deadline exceeded",
    });
  });
});

describe("robots cache across source acquisitions", () => {
  it("reuses rules across paths while keeping bytes and requests on the issuing call", async () => {
    const rules = "User-agent: *\nDisallow: /secret";
    const fetchImpl = transport((url) =>
      url.endsWith("robots.txt") ? response(rules) : response("ok"),
    );
    const first = await acquireTestSource("https://publisher.example/one", {
      fetchImpl,
    });
    const second = await acquireTestSource("https://publisher.example/two", {
      fetchImpl,
    });
    const blocked = await acquireTestSource(
      "https://publisher.example/secret",
      {
        fetchImpl,
      },
    );
    expect(first).toMatchObject({
      status: "ok",
      requests: 2,
      bytes: Buffer.byteLength(rules) + 2,
    });
    expect(second).toMatchObject({ status: "ok", requests: 1, bytes: 2 });
    expect(blocked).toMatchObject({ status: "blocked", requests: 0, bytes: 0 });
  });

  it("does not cache the guard's exempt robots.txt path as a loaded policy", async () => {
    const fetchImpl = transport(() =>
      response("User-agent: *\nDisallow: /secret"),
    );
    expect(
      await acquireTestSource("https://publisher.example/robots.txt", {
        fetchImpl,
      }),
    ).toMatchObject({ status: "ok", requests: 1 });
    expect(
      await acquireTestSource("https://publisher.example/secret", {
        fetchImpl,
      }),
    ).toMatchObject({ status: "blocked", requests: 1 });
  });

  it("expires successful and unavailable policies and uses the new caller's counters", async () => {
    const clock = vi.spyOn(Date, "now");
    let now = 2_000_000_000;
    clock.mockImplementation(() => now);
    try {
      let status = 503;
      const fetchImpl = transport((url) =>
        url.endsWith("robots.txt") ? response("", status) : response("ok"),
      );
      expect(
        await acquireTestSource("https://publisher.example/one", { fetchImpl }),
      ).toMatchObject({ status: "blocked", requests: 2 });
      expect(
        await acquireTestSource("https://publisher.example/two", { fetchImpl }),
      ).toMatchObject({ status: "blocked", requests: 0 });
      now += 10 * 60_000 + 1;
      status = 404;
      expect(
        await acquireTestSource("https://publisher.example/three", {
          fetchImpl,
        }),
      ).toMatchObject({ status: "ok", requests: 2 });
      expect(
        await acquireTestSource("https://publisher.example/four", {
          fetchImpl,
        }),
      ).toMatchObject({ status: "ok", requests: 1 });
      now += 24 * 60 * 60_000 + 1;
      expect(
        await acquireTestSource("https://publisher.example/five", {
          fetchImpl,
        }),
      ).toMatchObject({ status: "ok", requests: 2 });
    } finally {
      clock.mockRestore();
    }
  });

  it("isolates injected transports so policy from another fetcher cannot grant access", async () => {
    const allowed = transport((url) =>
      url.endsWith("robots.txt") ? response("", 404) : response("ok"),
    );
    const denied = transport(() => response("User-agent: *\nDisallow: /"));
    expect(
      (
        await acquireTestSource("https://publisher.example/feed", {
          fetchImpl: allowed,
        })
      ).status,
    ).toBe("ok");
    expect(
      await acquireTestSource("https://publisher.example/feed", {
        fetchImpl: denied,
      }),
    ).toMatchObject({ status: "blocked", requests: 1 });
  });

  it("keeps concurrent batch accounting independent and shares completed rules afterwards", async () => {
    const fetchImpl = transport(async (url) => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      return url.endsWith("robots.txt")
        ? response("User-agent: *")
        : response("ok");
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, (_, i) =>
        acquireTestSource(`https://publisher.example/${i}`, { fetchImpl }),
      ),
    );
    expect(results.every((result) => result.status === "ok")).toBe(true);
    expect(results.reduce((sum, result) => sum + result.requests, 0)).toBe(
      fetchImpl.mock.calls.length,
    );
    const maintenance = await acquireTestSource(
      "https://publisher.example/later",
      {
        fetchImpl,
      },
    );
    expect(maintenance).toMatchObject({ status: "ok", requests: 1, bytes: 2 });
  });
});
