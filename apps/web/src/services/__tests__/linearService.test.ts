import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adminDb } from "@/services/firebaseAdmin";
import { encryptToken } from "@/lib/tokenEncryption";
import { createFirestoreFixture } from "@/test/firestoreFixture";

let fixture: ReturnType<typeof createFirestoreFixture>;
beforeEach(() => {
  fixture = createFirestoreFixture();
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: fixture.db.collection,
  });
  vi.stubEnv("OAUTH_ENCRYPTION_KEY", "test-linear-encryption-key");
});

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
  vi.unstubAllEnvs();
  Reflect.deleteProperty(adminDb, "collection");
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
    expect(r?.occurredAt).toEqual(new Date("2026-06-13T12:00:00Z"));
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
  it("stores real ciphertext for both secrets, readable only through credential accessors", async () => {
    const {
      storeLinearCredentials,
      getLinearCredentials,
      openLinearAccessToken,
      openLinearWebhookSecret,
    } = await import("@/services/linearService");
    fixture.seed("builders/builder-1", { displayName: "Builder" });
    fixture.seed("builders/builder-2", { linearAccessToken: "another-owner" });

    await storeLinearCredentials("builder-1", {
      accessToken: "access-token",
      workspaceId: "workspace-1",
      workspaceName: "Buffalo",
      webhookId: "webhook-1",
      webhookSecret: "webhook-secret",
    });
    const creds = await getLinearCredentials("builder-1");
    expect(creds).toMatchObject({
      linearWorkspaceId: "workspace-1",
      linearWorkspaceName: "Buffalo",
      linearWebhookId: "webhook-1",
      linearConnectedAt: expect.any(String),
    });
    expect(creds?.linearAccessToken).not.toBe("access-token");
    expect(creds?.linearWebhookSecret).not.toBe("webhook-secret");
    expect(openLinearAccessToken(creds!)).toBe("access-token");
    expect(openLinearWebhookSecret(creds!)).toBe("webhook-secret");
    expect(fixture.values.get("builders/builder-1")?.["displayName"]).toBe(
      "Builder",
    );
    expect(
      fixture.values.get("builders/builder-2")?.["linearAccessToken"],
    ).toBe("another-owner");
  });

  it("clears every stored Linear field on disconnect without touching another owner", async () => {
    const {
      clearLinearCredentials,
      getLinearCredentials,
      findBuilderByLinearWebhookId,
    } = await import("@/services/linearService");
    fixture.seed("builders/builder-1", {
      displayName: "Builder",
      linearAccessToken: encryptToken("token"),
      linearConnectedAt: "2026-08-25T00:00:00Z",
      linearWorkspaceId: "workspace-1",
      linearWorkspaceName: "Buffalo",
      linearWebhookId: "webhook-1",
      linearWebhookSecret: encryptToken("secret"),
    });
    fixture.seed("builders/builder-2", { linearAccessToken: "other-owner" });
    await clearLinearCredentials("builder-1");
    await expect(getLinearCredentials("builder-1")).resolves.toBeNull();
    await expect(findBuilderByLinearWebhookId("webhook-1")).resolves.toBeNull();
    expect(
      Object.keys(fixture.values.get("builders/builder-1")!).filter((key) =>
        key.startsWith("linear"),
      ),
    ).toEqual([]);
    expect(fixture.values.get("builders/builder-1")?.["displayName"]).toBe(
      "Builder",
    );
    expect(
      fixture.values.get("builders/builder-2")?.["linearAccessToken"],
    ).toBe("other-owner");
  });

  it("distinguishes absent or disconnected records and omits unrelated private data", async () => {
    const { getLinearCredentials } = await import("@/services/linearService");
    await expect(getLinearCredentials("missing")).resolves.toBeNull();
    fixture.seed("builders/disconnected", {
      linearWorkspaceId: "workspace-only",
    });
    await expect(getLinearCredentials("disconnected")).resolves.toBeNull();
    const token = encryptToken("access-token");
    fixture.seed("builders/connected", {
      linearAccessToken: token,
      privateField: "never returned",
    });
    const credentials = await getLinearCredentials("connected");
    expect(credentials?.linearAccessToken).toBe(token);
    expect(credentials).not.toHaveProperty("privateField");
  });

  it("resolves only the builder that owns the delivered webhook", async () => {
    const { findBuilderByLinearWebhookId } =
      await import("@/services/linearService");
    fixture.seed("builders/other-owner", {
      linearWebhookId: "webhook-other",
      linearAccessToken: "other-token",
    });
    const token = encryptToken("access-token");
    const secret = encryptToken("webhook-secret");
    fixture.seed("builders/builder-1", {
      linearAccessToken: token,
      linearWebhookId: "webhook-1",
      linearWebhookSecret: secret,
      privateField: "never returned",
    });
    const match = await findBuilderByLinearWebhookId("webhook-1");
    expect(match).toMatchObject({
      builderId: "builder-1",
      creds: { linearAccessToken: token, linearWebhookSecret: secret },
    });
    expect(match?.creds).not.toHaveProperty("privateField");
    await expect(
      findBuilderByLinearWebhookId("unknown-webhook"),
    ).resolves.toBeNull();
  });

  it.each([{ status: "suspended" }, { status: "deleted" }, { disabled: true }])(
    "does not expose webhook credentials for a disabled builder: %j",
    async (status) => {
      const { findBuilderByLinearWebhookId } =
        await import("@/services/linearService");
      fixture.seed("builders/builder-1", {
        ...status,
        linearWebhookId: "webhook-1",
        linearAccessToken: encryptToken("token"),
        linearWebhookSecret: encryptToken("secret"),
      });
      await expect(
        findBuilderByLinearWebhookId("webhook-1"),
      ).resolves.toBeNull();
    },
  );

  it("opens real encrypted credentials and rejects absent, tampered, or wrong-key ciphertext", async () => {
    const { openLinearAccessToken, openLinearWebhookSecret } =
      await import("@/services/linearService");
    expect(openLinearAccessToken({})).toBeNull();
    expect(openLinearWebhookSecret({})).toBeNull();
    const token = encryptToken("token");
    const secret = encryptToken("secret");
    expect(openLinearAccessToken({ linearAccessToken: token })).toBe("token");
    expect(openLinearWebhookSecret({ linearWebhookSecret: secret })).toBe(
      "secret",
    );
    expect(openLinearAccessToken({ linearAccessToken: "bad" })).toBeNull();
    expect(openLinearWebhookSecret({ linearWebhookSecret: "bad" })).toBeNull();
    const corrupted = Buffer.from(token, "base64");
    corrupted[corrupted.length - 1] = corrupted[corrupted.length - 1]! ^ 1;
    expect(
      openLinearAccessToken({
        linearAccessToken: corrupted.toString("base64"),
      }),
    ).toBeNull();
    vi.stubEnv("OAUTH_ENCRYPTION_KEY", "different-key");
    expect(openLinearAccessToken({ linearAccessToken: token })).toBeNull();
    expect(openLinearWebhookSecret({ linearWebhookSecret: secret })).toBeNull();
  });
});
