// oxlint-disable anti-slop/no-module-mocking -- isolate credential persistence from Firestore and token crypto.
import { createHmac } from "crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

const { builderDoc, builderCollection, fakeAdminDb, encryptMock, decryptMock } =
  vi.hoisted(() => {
    const builderDoc = {
      update: vi.fn(async () => undefined),
      get: vi.fn(async () => ({ exists: false, data: () => undefined })),
      where: vi.fn(),
    };
    const builderCollection = {
      doc: vi.fn(() => builderDoc),
      where: vi.fn(() => builderDoc),
    };
    return {
      builderDoc,
      builderCollection,
      fakeAdminDb: { collection: vi.fn(() => builderCollection) },
      encryptMock: vi.fn((value: string) => `encrypted:${value}`),
      decryptMock: vi.fn((value: string) => {
        if (!value.startsWith("encrypted:")) {
          throw new Error("invalid token");
        }
        return value.slice("encrypted:".length);
      }),
    };
  });

vi.mock("@/services/firebaseAdmin", () => ({ adminDb: fakeAdminDb }));
vi.mock("@/lib/tokenEncryption", () => ({
  encryptToken: encryptMock,
  decryptToken: decryptMock,
}));

import {
  deleteLinearWebhook,
  exchangeLinearCode,
  fetchLinearViewer,
  normalizeLinearWebhook,
  registerLinearWebhook,
  verifyLinearSignature,
  type LinearWebhookPayload,
} from "@/services/linearService";

const originalFetch = globalThis.fetch;
const originalLinearEnv = {
  clientId: process.env["LINEAR_CLIENT_ID"],
  clientSecret: process.env["LINEAR_CLIENT_SECRET"],
};

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
  if (originalLinearEnv.clientId === undefined) {
    delete process.env["LINEAR_CLIENT_ID"];
  } else {
    process.env["LINEAR_CLIENT_ID"] = originalLinearEnv.clientId;
  }
  if (originalLinearEnv.clientSecret === undefined) {
    delete process.env["LINEAR_CLIENT_SECRET"];
  } else {
    process.env["LINEAR_CLIENT_SECRET"] = originalLinearEnv.clientSecret;
  }
});

// verifyLinearSignature + normalizeLinearWebhook are pure — no Firestore, no
// OAuth, no fetch. These pin the boundary contract: verify the signature, and
// only a real completion becomes a record entry.

const SECRET = "test_webhook_secret_deadbeef";

function sign(body: string, secret = SECRET): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

describe("verifyLinearSignature", () => {
  it("accepts a correctly-signed body", () => {
    const body = JSON.stringify({ hello: "world" });
    expect(verifyLinearSignature(body, sign(body), SECRET)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const body = JSON.stringify({ hello: "world" });
    const sig = sign(body);
    expect(verifyLinearSignature(body + "x", sig, SECRET)).toBe(false);
  });

  it("rejects the wrong secret", () => {
    const body = JSON.stringify({ hello: "world" });
    expect(verifyLinearSignature(body, sign(body), "other_secret")).toBe(false);
  });

  it("rejects a missing or malformed signature", () => {
    const body = "{}";
    expect(verifyLinearSignature(body, null, SECRET)).toBe(false);
    expect(verifyLinearSignature(body, "not-hex-zz", SECRET)).toBe(false);
  });
});

describe("normalizeLinearWebhook", () => {
  function completed(extra: Partial<LinearWebhookPayload["data"]> = {}) {
    return {
      action: "update",
      type: "Issue",
      createdAt: "2026-06-13T12:00:00Z",
      webhookId: "wh_1",
      data: {
        id: "issue_abc",
        title: "Wire up the calendar poll",
        url: "https://linear.app/acme/issue/ACM-12",
        state: { name: "Done", type: "completed" },
        completedAt: "2026-06-13T12:00:00Z",
        ...extra,
      },
    } satisfies LinearWebhookPayload;
  }

  it("normalizes a completed issue into a kept entry", () => {
    const r = normalizeLinearWebhook(completed());
    expect(r).not.toBeNull();
    expect(r?.sourceRef).toBe("linear:issue:issue_abc");
    expect(r?.title).toBe("Wire up the calendar poll");
    expect(r?.url).toBe("https://linear.app/acme/issue/ACM-12");
    expect(r?.occurredAt instanceof Date).toBe(true);
  });

  it("keeps a completedAt issue even without a completed state type", () => {
    const r = normalizeLinearWebhook(
      completed({ state: { name: "Closed", type: "canceled" } }),
    );
    expect(r).not.toBeNull();
  });

  it("drops a non-completed issue (backlog/started)", () => {
    const r = normalizeLinearWebhook({
      action: "update",
      type: "Issue",
      webhookId: "wh_1",
      data: {
        id: "issue_x",
        title: "Still in progress",
        state: { name: "In Progress", type: "started" },
      },
    });
    expect(r).toBeNull();
  });

  it("drops non-Issue payloads and payloads without a data id", () => {
    expect(
      normalizeLinearWebhook({ type: "Comment", webhookId: "w" }),
    ).toBeNull();
    expect(
      normalizeLinearWebhook({
        type: "Issue",
        webhookId: "w",
        data: { title: "no id" },
      }),
    ).toBeNull();
  });

  it("carries the Linear project name for matching", () => {
    const r = normalizeLinearWebhook(
      completed({ project: { id: "p1", name: "Buffalo Projects" } }),
    );
    expect(r?.linearProjectName).toBe("Buffalo Projects");
  });

  it("falls back to a sane title when none is present", () => {
    const r = normalizeLinearWebhook(completed({ title: undefined }));
    expect(r?.title).toBe("Completed a Linear issue");
  });
});

describe("Linear external-client boundaries", () => {
  it("exchanges an OAuth code with the configured redirect URI", async () => {
    process.env["LINEAR_CLIENT_ID"] = "client-id";
    process.env["LINEAR_CLIENT_SECRET"] = "client-secret";
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ access_token: "access-token" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    globalThis.fetch = fetchMock;

    await expect(
      exchangeLinearCode("oauth-code", "https://buffaloprojects.com/callback"),
    ).resolves.toBe("access-token");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.linear.app/oauth/token",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining(
          "redirect_uri=https%3A%2F%2Fbuffaloprojects.com%2Fcallback",
        ),
      }),
    );
  });

  it("returns null for unconfigured or rejected OAuth exchanges", async () => {
    delete process.env["LINEAR_CLIENT_ID"];
    delete process.env["LINEAR_CLIENT_SECRET"];
    await expect(
      exchangeLinearCode("code", "https://example.com/callback"),
    ).rejects.toThrow("Linear OAuth not configured");

    process.env["LINEAR_CLIENT_ID"] = "client-id";
    process.env["LINEAR_CLIENT_SECRET"] = "client-secret";
    globalThis.fetch = vi.fn(async () => new Response("no", { status: 401 }));
    await expect(
      exchangeLinearCode("code", "https://example.com/callback"),
    ).resolves.toBeNull();
  });

  it("normalizes successful workspace and webhook GraphQL responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { organization: { id: "workspace-1", name: "Buffalo" } },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { webhookCreate: { success: true, webhook: { id: "wh-1" } } },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { webhookDelete: { success: true } } }),
          {
            status: 200,
          },
        ),
      );
    globalThis.fetch = fetchMock;

    await expect(fetchLinearViewer("token")).resolves.toEqual({
      workspaceId: "workspace-1",
      workspaceName: "Buffalo",
    });
    await expect(
      registerLinearWebhook("token", "https://example.com/webhook"),
    ).resolves.toMatchObject({
      webhookId: "wh-1",
      secret: expect.stringMatching(/^[0-9a-f]{48}$/),
    });
    await expect(deleteLinearWebhook("token", "wh-1")).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "token" }),
        body: expect.stringContaining("WebhookCreate"),
      }),
    );
  });

  it("conservatively returns null for GraphQL HTTP and payload errors", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ errors: [{ message: "bad token" }] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { webhookDelete: { success: false } } }),
          {
            status: 200,
          },
        ),
      );

    await expect(fetchLinearViewer("token")).resolves.toBeNull();
    await expect(
      registerLinearWebhook("token", "https://example.com/webhook"),
    ).resolves.toBeNull();
    await expect(deleteLinearWebhook("token", "wh-1")).resolves.toBe(false);
  });
});

describe("Linear credential persistence", () => {
  afterEach(() => {
    builderDoc.update.mockClear();
    builderDoc.get.mockReset();
    builderCollection.where.mockReset();
    encryptMock.mockClear();
    decryptMock.mockClear();
  });

  it("stores all optional connection fields encrypted where required", async () => {
    const { storeLinearCredentials } = await import("@/services/linearService");

    await storeLinearCredentials("builder-1", {
      accessToken: "access-token",
      workspaceId: "workspace-1",
      workspaceName: "Buffalo",
      webhookId: "webhook-1",
      webhookSecret: "webhook-secret",
    });

    expect(builderDoc.update).toHaveBeenCalledWith(
      expect.objectContaining({
        linearAccessToken: "encrypted:access-token",
        linearWorkspaceId: "workspace-1",
        linearWorkspaceName: "Buffalo",
        linearWebhookId: "webhook-1",
        linearWebhookSecret: "encrypted:webhook-secret",
        lastActiveAt: expect.anything(),
      }),
    );
    expect(encryptMock).toHaveBeenCalledWith("access-token");
    expect(encryptMock).toHaveBeenCalledWith("webhook-secret");
  });

  it("clears every stored Linear field on disconnect", async () => {
    const { clearLinearCredentials } = await import("@/services/linearService");

    await clearLinearCredentials("builder-1");

    expect(builderDoc.update).toHaveBeenCalledWith(
      expect.objectContaining({
        linearAccessToken: expect.anything(),
        linearConnectedAt: expect.anything(),
        linearWorkspaceId: expect.anything(),
        linearWorkspaceName: expect.anything(),
        linearWebhookId: expect.anything(),
        linearWebhookSecret: expect.anything(),
        lastActiveAt: expect.anything(),
      }),
    );
  });

  it("distinguishes missing, disconnected, and connected builder records", async () => {
    const { getLinearCredentials } = await import("@/services/linearService");

    builderDoc.get.mockResolvedValueOnce({
      exists: false,
      data: () => undefined,
    });
    await expect(getLinearCredentials("missing")).resolves.toBeNull();

    builderDoc.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({ linearWorkspaceId: "workspace-only" }),
    });
    await expect(getLinearCredentials("disconnected")).resolves.toBeNull();

    builderDoc.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        linearAccessToken: "encrypted:access-token",
        linearConnectedAt: "2026-08-25T00:00:00Z",
        linearWorkspaceId: "workspace-1",
        linearWorkspaceName: "Buffalo",
        linearWebhookId: "webhook-1",
        linearWebhookSecret: "encrypted:webhook-secret",
      }),
    });
    await expect(getLinearCredentials("connected")).resolves.toEqual({
      linearAccessToken: "encrypted:access-token",
      linearConnectedAt: "2026-08-25T00:00:00Z",
      linearWorkspaceId: "workspace-1",
      linearWorkspaceName: "Buffalo",
      linearWebhookId: "webhook-1",
      linearWebhookSecret: "encrypted:webhook-secret",
    });
  });

  it("finds a builder by webhook id and preserves encrypted credentials", async () => {
    const { findBuilderByLinearWebhookId } =
      await import("@/services/linearService");
    const queryResult = {
      empty: false,
      docs: [
        {
          id: "builder-1",
          data: () => ({
            linearAccessToken: "encrypted:access-token",
            linearWebhookId: "webhook-1",
            linearWebhookSecret: "encrypted:webhook-secret",
          }),
        },
      ],
    };
    builderCollection.where.mockReturnValueOnce({
      limit: vi.fn(() => ({ get: vi.fn(async () => queryResult) })),
    });

    await expect(findBuilderByLinearWebhookId("webhook-1")).resolves.toEqual({
      builderId: "builder-1",
      creds: expect.objectContaining({
        linearAccessToken: "encrypted:access-token",
        linearWebhookSecret: "encrypted:webhook-secret",
      }),
    });
    expect(builderCollection.where).toHaveBeenCalledWith(
      "linearWebhookId",
      "==",
      "webhook-1",
    );
  });

  it("does not resolve webhook credentials for a suspended builder", async () => {
    const { findBuilderByLinearWebhookId } =
      await import("@/services/linearService");
    builderCollection.where.mockReturnValueOnce({
      limit: vi.fn(() => ({
        get: vi.fn(async () => ({
          empty: false,
          docs: [
            {
              id: "builder-1",
              data: () => ({
                status: "suspended",
                linearWebhookId: "webhook-1",
                linearWebhookSecret: "encrypted:webhook-secret",
              }),
            },
          ],
        })),
      })),
    });

    await expect(findBuilderByLinearWebhookId("webhook-1")).resolves.toBeNull();
  });

  it("opens valid encrypted credentials and rejects absent or corrupt values", async () => {
    const {
      openLinearAccessToken,
      openLinearWebhookSecret,
      storeLinearWebhookLookup,
    } = await import("@/services/linearService");

    expect(openLinearAccessToken({})).toBeNull();
    expect(
      openLinearAccessToken({ linearAccessToken: "encrypted:token" }),
    ).toBe("token");
    expect(openLinearAccessToken({ linearAccessToken: "bad" })).toBeNull();
    expect(openLinearWebhookSecret({})).toBeNull();
    expect(
      openLinearWebhookSecret({ linearWebhookSecret: "encrypted:secret" }),
    ).toBe("secret");
    expect(openLinearWebhookSecret({ linearWebhookSecret: "bad" })).toBeNull();
    await expect(
      storeLinearWebhookLookup("builder-1", "secret"),
    ).resolves.toBeUndefined();
  });
});
