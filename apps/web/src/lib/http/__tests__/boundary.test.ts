import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  readBuildBody,
  readJsonRecord,
  readJsonWithinLimit,
  readTextWithinLimit,
} from "../body";
import { rateLimitResponse } from "../limiterVerdict";
import { operationErrorResponse } from "../operationError";
import { createSessionCookieClient } from "../sessionCookie";

import { selectBuilderIdentity } from "@/builders/requestIdentity";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";

function request(
  body: string,
  headers: HeadersInit = { "Content-Type": "application/json" },
): Request {
  return new Request("https://buffaloprojects.com/api/test", {
    method: "POST",
    headers,
    body,
  });
}

afterEach(() => vi.restoreAllMocks());

describe("HTTP admission contracts", () => {
  it("retains character-count limits separately from byte limits", async () => {
    await expect(readTextWithinLimit(request("éé"), 2)).resolves.toBe("éé");
    await expect(
      readTextWithinLimit(request("éé"), 2, "bytes"),
    ).resolves.toBeNull();
  });

  it("cancels an overlong stream and releases its reader", async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("abcd"));
      },
      cancel,
    });
    const input = new Request("https://buffaloprojects.com/api/test", {
      method: "POST",
      body: stream,
      ...{ duplex: "half" },
    });
    await expect(readTextWithinLimit(input, 3, "bytes")).resolves.toBeNull();
    expect(cancel).toHaveBeenCalledOnce();
    expect(input.body?.locked).toBe(false);
  });

  it("distinguishes oversized webhook bodies from malformed JSON", async () => {
    await expect(
      readJsonWithinLimit(request("{}", { "Content-Length": "100" }), 10),
    ).resolves.toEqual({ kind: "too-large" });
    await expect(readJsonWithinLimit(request("{"), 10)).resolves.toEqual({
      kind: "invalid",
    });
    await expect(readJsonWithinLimit(request("{}"), 10)).resolves.toEqual({
      kind: "ok",
      value: {},
    });
  });

  it("retains the existing operation-body error messages and class", async () => {
    const schema = z.object({ title: z.string() });
    await expect(readBuildBody(request("{}"), schema)).rejects.toEqual(
      new BuildInvalid("Request does not match this operation"),
    );
    await expect(readBuildBody(request("{}", {}), schema)).rejects.toEqual(
      new BuildInvalid("Send application/json"),
    );
    await expect(
      readBuildBody(request("x".repeat(32769)), schema),
    ).rejects.toEqual(new BuildInvalid("Request body exceeds 32 KiB"));
    await expect(readJsonRecord(request("[]"))).rejects.toMatchObject({
      issues: [{ message: "Request body must be a JSON object" }],
    });
  });

  it("tries a session before an owner key, while actor mode never falls back from an invalid key", async () => {
    const input = request("{}", { Authorization: "Bearer bp_inactive" });
    const session = vi.fn(async () => ({ uid: "owner" }));
    const key = vi.fn(async () => null);
    await expect(
      selectBuilderIdentity(input, "session-or-key", {}, { session, key }),
    ).resolves.toEqual({ uid: "owner", actor: "owner" });
    expect(key).not.toHaveBeenCalled();
    await expect(
      selectBuilderIdentity(input, "actor", {}, { session, key }),
    ).resolves.toBeNull();
    expect(session).toHaveBeenCalledOnce();
    expect(key).toHaveBeenCalledOnce();
  });

  it("preserves domain error status and each disclosure policy", async () => {
    const policy = {
      invalidMessage: "Invalid record",
      unavailableMessage: "Unavailable",
      logPrefix: "[test]",
    };
    const concealed = operationErrorResponse(
      new BuildForbidden("Private storage details"),
      policy,
    );
    expect(concealed.status).toBe(403);
    expect(await concealed.json()).toEqual({
      error: "This record is unavailable",
    });
    expect(concealed.headers.get("Cache-Control")).toBe("private, no-store");
    const disclosed = operationErrorResponse(
      new BuildForbidden("Project is unavailable"),
      { ...policy, discloseForbidden: true },
    );
    expect(await disclosed.json()).toEqual({ error: "Project is unavailable" });
    expect(
      operationErrorResponse(new BuildConflict("Changed"), policy).status,
    ).toBe(409);
    expect(
      operationErrorResponse(new BuildInvalid("Invalid"), policy).status,
    ).toBe(400);
  });

  it("never continues a denied limiter verdict, including legacy injected ports", () => {
    const response = new Response("limited", {
      status: 429,
      headers: { "Retry-After": "12" },
    });
    expect(rateLimitResponse({ allowed: false, response })).toBe(response);
    expect(rateLimitResponse({ allowed: false })?.status).toBe(429);
    expect(rateLimitResponse({ allowed: true })).toBeNull();
  });
});

describe("navigation session cookie", () => {
  it("requires a successful server response", async () => {
    const update = createSessionCookieClient(
      vi.fn(async () => new Response(null, { status: 503 })),
    );
    await expect(update(true)).rejects.toThrow(
      "Failed to update session cookie via API",
    );
  });

  it("coalesces concurrent writes and keeps sign-out after a pending sign-in", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const methods: string[] = [];
    const update = createSessionCookieClient(
      vi.fn(async (_input, init) => {
        methods.push(init?.method ?? "");
        if (init?.method === "POST") {
          await gate;
        }
        return new Response("{}", { status: 200 });
      }),
    );
    const signedIn = update(true);
    expect(update(true)).toBe(signedIn);
    const signedOut = update(false);
    await Promise.resolve();
    expect(methods).toEqual(["POST"]);
    release();
    await Promise.all([signedIn, signedOut]);
    expect(methods).toEqual(["POST", "DELETE"]);
  });
});
