import { EventEmitter } from "node:events";
import { Readable } from "node:stream";

import { beforeEach, describe, expect, it, vi } from "vitest";

const { httpRequest, httpsRequest, written } = vi.hoisted(() => ({
  written: vi.fn(),
  httpRequest: vi.fn(),
  httpsRequest: vi.fn(),
}));

vi.mock("node:http", async (importOriginal) => {
  const actual = (await importOriginal()) as object;
  return { ...actual, request: httpRequest };
});

vi.mock("node:https", async (importOriginal) => {
  const actual = (await importOriginal()) as object;
  return { ...actual, request: httpsRequest };
});

import { fetchPinnedHttp } from "@/lib/http/pinnedHttpFetch";

function successfulRequest(request: ReturnType<typeof vi.fn>, body = "ok") {
  request.mockImplementation(
    (
      _options: unknown,
      callback: (
        response: Readable & {
          statusCode: number;
          statusMessage: string;
          headers: Record<string, string>;
        },
      ) => void,
    ) => {
      const outgoing = new EventEmitter() as EventEmitter & {
        end: (sent?: string) => void;
      };
      outgoing.end = (sent) => {
        written(sent);
        const incoming = Readable.from([Buffer.from(body)]) as Readable & {
          statusCode: number;
          statusMessage: string;
          headers: Record<string, string>;
        };
        incoming.statusCode = 200;
        incoming.statusMessage = "OK";
        incoming.headers = { "content-type": "text/plain" };
        callback(incoming);
      };
      return outgoing;
    },
  );
}

describe("fetchPinnedHttp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    successfulRequest(httpRequest);
    successfulRequest(httpsRequest);
  });

  it("connects to the validated address with the original HTTP Host", async () => {
    const response = await fetchPinnedHttp(
      "http://rebind.example:8080/path?q=1",
      {
        headers: { Accept: "text/html", Host: "attacker-override.invalid" },
        resolvedAddress: { address: "93.184.216.34", family: 4 },
      },
    );

    expect(await response.text()).toBe("ok");
    expect(httpRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        hostname: "93.184.216.34",
        family: 4,
        port: "8080",
        path: "/path?q=1",
        agent: false,
        headers: expect.objectContaining({
          host: "rebind.example:8080",
          accept: "text/html",
          "accept-encoding": "identity",
        }),
      }),
      expect.any(Function),
    );
  });

  it("uses the original hostname for TLS SNI while connecting to the pinned IP", async () => {
    await fetchPinnedHttp("https://secure.example/private", {
      resolvedAddress: { address: "203.0.113.10", family: 4 },
    });

    expect(httpsRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        hostname: "203.0.113.10",
        servername: "secure.example",
        headers: expect.objectContaining({ host: "secure.example" }),
      }),
      expect.any(Function),
    );
  });

  it("posts text whole, with its length in bytes, and nothing else", async () => {
    const resolvedAddress = { address: "203.0.113.10", family: 4 } as const;
    await fetchPinnedHttp("https://hooks.example/1", {
      method: "POST",
      body: "caf\u00e9",
      resolvedAddress,
    });
    expect(httpsRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "content-length": "5" }),
      }),
      expect.any(Function),
    );
    expect(written).toHaveBeenCalledWith("caf\u00e9");
    await expect(
      fetchPinnedHttp("https://hooks.example/1", {
        method: "PUT",
        resolvedAddress,
      }),
    ).rejects.toThrow();
  });
});
