import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  PerHostLimiter,
  checkUrl,
  registrableDomain,
} from "../urlHealthService";

describe("urlHealthService", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("rejects malformed and unsafe URL schemes before making a request", async () => {
    await expect(checkUrl("not a url")).resolves.toEqual({
      status: "unknown",
      latencyMs: 0,
      finalUrl: "not a url",
      error: "invalid-url",
    });
    await expect(checkUrl("ftp://example.com/file")).resolves.toEqual({
      status: "unknown",
      latencyMs: 0,
      finalUrl: "ftp://example.com/file",
      error: "bad-scheme:ftp:",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("classifies live, rate-limited, and failed HEAD responses", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));

    await expect(checkUrl("https://example.com/live")).resolves.toMatchObject({
      status: "live",
      httpStatus: 204,
    });
    await expect(checkUrl("https://example.com/rate-limited")).resolves.toMatchObject({
      status: "unknown",
      httpStatus: 429,
    });
    await expect(checkUrl("https://example.com/down")).resolves.toMatchObject({
      status: "down",
      httpStatus: 500,
    });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "HEAD" });
  });

  it("falls back from HEAD to ranged GET for unsupported methods", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 405 }))
      .mockResolvedValueOnce(
        new Response(null, { status: 200, headers: { Location: "/final" } }),
      );

    await expect(checkUrl("https://example.com/project")).resolves.toMatchObject({
      status: "live",
      httpStatus: 200,
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://example.com/project",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Range: "bytes=0-1023" }),
      }),
    );
  });

  it("returns a down result for provider errors and aborts a timed-out probe", async () => {
    fetchMock.mockRejectedValueOnce("provider unavailable");
    await expect(checkUrl("https://example.com/error")).resolves.toMatchObject({
      status: "down",
      finalUrl: "https://example.com/error",
      error: "provider unavailable",
    });

    vi.useFakeTimers();
    fetchMock.mockImplementationOnce((_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("The operation was aborted"));
        });
      }),
    );
    const pending = checkUrl("https://example.com/slow");
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).resolves.toMatchObject({
      status: "down",
      error: "The operation was aborted",
    });
  });

  it("paces requests per host and reports hostnames for valid or malformed URLs", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-25T12:00:00Z"));
    const limiter = new PerHostLimiter(100);
    await limiter.waitFor("example.com");
    const second = limiter.waitFor("example.com");
    await vi.advanceTimersByTimeAsync(100);
    await expect(second).resolves.toBeUndefined();

    expect(registrableDomain("https://www.example.com/path")).toBe(
      "www.example.com",
    );
    expect(registrableDomain("not a url")).toBe("unknown");
  });
});
