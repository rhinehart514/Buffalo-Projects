import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { authenticatedJsonRequest } from "../authenticatedJsonRequest";
import { mcpJsonRpcError, mcpRequestEnvelope } from "../mcp";
import {
  mockAuthSignedIn,
  mockAuthSignedOut,
} from "@/test/setup/firebase-mocks";

beforeEach(() => mockAuthSignedIn());
afterEach(() => {
  mockAuthSignedIn();
  vi.restoreAllMocks();
});
const schema = z.object({ count: z.number() });

describe("authenticated schema requests", () => {
  it("sends a private authenticated GET and validates its response", async () => {
    const controller = new AbortController();
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.method).toBe("GET");
      expect(init?.body).toBeUndefined();
      expect(init?.cache).toBe("no-store");
      expect(init?.signal).toBe(controller.signal);
      expect(new Headers(init?.headers).get("Authorization")).toBe(
        "Bearer test-token",
      );
      return Response.json({ count: 2 });
    });
    expect(
      await authenticatedJsonRequest(
        "/private",
        schema,
        undefined,
        "POST",
        fetcher,
        controller.signal,
      ),
    ).toEqual({ count: 2 });
  });

  it("sends JSON writes with the selected method", async () => {
    const fetcher = async (_url: string, init?: RequestInit) => {
      expect(init?.method).toBe("PATCH");
      expect(init?.body).toBe('{"count":3}');
      expect(new Headers(init?.headers).get("Content-Type")).toBe(
        "application/json",
      );
      return Response.json({ count: 3 });
    };
    expect(
      await authenticatedJsonRequest(
        "/private",
        schema,
        '{"count":3}',
        "PATCH",
        fetcher,
      ),
    ).toEqual({ count: 3 });
  });

  it("rejects missing authentication without sending a request", async () => {
    mockAuthSignedOut();
    let sent = false;
    await expect(
      authenticatedJsonRequest(
        "/private",
        schema,
        undefined,
        "POST",
        async () => {
          sent = true;
          return Response.json({ count: 0 });
        },
      ),
    ).rejects.toThrow(
      "Sign in again to continue. Your saved work is unchanged.",
    );
    expect(sent).toBe(false);
  });

  it.each([
    [{ error: "Owner access required" }, "Owner access required"],
    [{ error: "" }, "Request failed (403)"],
    [{ error: 42 }, "Request failed (403)"],
    [{}, "Request failed (403)"],
  ])(
    "preserves structured errors and safely falls back for %j",
    async (payload, message) => {
      await expect(
        authenticatedJsonRequest(
          "/private",
          schema,
          undefined,
          "POST",
          async () => Response.json(payload, { status: 403 }),
        ),
      ).rejects.toThrow(String(message));
    },
  );

  it("rejects malformed success payloads", async () => {
    await expect(
      authenticatedJsonRequest(
        "/private",
        schema,
        undefined,
        "POST",
        async () => Response.json({ count: "wrong" }),
      ),
    ).rejects.toBeInstanceOf(z.ZodError);
  });
});

describe("MCP envelope validation", () => {
  it.each([
    ["{}", { id: null, method: null, batch: false }],
    ['{"id":"a"}', { id: "a", method: null, batch: false }],
    ['{"method":"ping"}', { id: null, method: "ping", batch: false }],
    ['{"id":0,"method":"ping"}', { id: 0, method: "ping", batch: false }],
    ["[]", { id: null, method: null, batch: true }],
    ["null", { id: null, method: null, batch: false }],
    ["{", { id: null, method: null, batch: false }],
  ])(
    "decodes %s without consuming the original body",
    async (raw, expected) => {
      const request = new Request("https://bp.test/mcp", {
        method: "POST",
        body: raw,
      });
      expect(await mcpRequestEnvelope(request)).toEqual(expected);
      expect(await request.text()).toBe(raw);
    },
  );
  it("returns JSON RPC errors with CORS and an explicit status", async () => {
    const response = mcpJsonRpcError(null, -32600, "Invalid Request", 400);
    expect(response.status).toBe(400);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await response.json()).toEqual({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request" },
    });
  });
});
