import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyApiKey } from "@/services/http/apiKeyAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const apiKey = "bp_test-key";
const now = new Date("2026-11-05T12:00:00.000Z");
let fixture: ReturnType<typeof createFirestoreFixture>;

function request(authorization = `Bearer ${apiKey}`): Request {
  return new Request("http://localhost/api/builder/projects", {
    headers: { Authorization: authorization },
  });
}

interface BuilderCredentialPatch {
  status?: string;
  disabled?: boolean;
  apiKeyExpiresAt?: string | null;
}

function matchingBuilder(data: BuilderCredentialPatch = {}) {
  fixture.seed("builders/builder-1", {
    apiKeyHash: createHash("sha256").update(apiKey).digest("hex"),
    email: "builder@example.com",
    status: "active",
    apiKeyExpiresAt: new Date(now.getTime() + 60_000).toISOString(),
    ...data,
  });
}

describe("verifyApiKey", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    fixture = createFirestoreFixture();
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: fixture.db.collection,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(adminDb, "collection");
    vi.useRealTimers();
  });

  it("resolves the hashed credential to only its active builder", async () => {
    fixture.seed("builders/another-builder", {
      apiKeyHash: createHash("sha256").update("bp_other-key").digest("hex"),
      email: "someone-else@example.com",
      apiKeyExpiresAt: new Date(now.getTime() + 60_000).toISOString(),
    });
    matchingBuilder();

    await expect(verifyApiKey(request())).resolves.toEqual({
      uid: "builder-1",
      email: "builder@example.com",
    });
    await expect(
      verifyApiKey(request("Bearer bp_unknown")),
    ).resolves.toBeNull();
  });

  it.each([
    undefined,
    null,
    "2026-11-05T11:59:59.000Z",
    now.toISOString(),
    "not-a-timestamp",
  ])(
    "rejects an expired or malformed key expiry: %s",
    async (apiKeyExpiresAt) => {
      matchingBuilder({ apiKeyExpiresAt });
      await expect(verifyApiKey(request())).resolves.toBeNull();
    },
  );

  it.each([
    ["suspended", { status: "suspended" }],
    ["deleted", { status: "deleted" }],
    ["disabled by status", { status: "disabled" }],
    ["disabled by flag", { disabled: true }],
  ])(
    "rejects a %s builder even with an unexpired matching key",
    async (_label, data) => {
      matchingBuilder(data);
      await expect(verifyApiKey(request())).resolves.toBeNull();
    },
  );

  it.each(["", "Bearer regular-token", "Basic bp_test-key"])(
    "rejects a missing or non-API-key bearer: %s",
    async (authorization) => {
      matchingBuilder();
      await expect(verifyApiKey(request(authorization))).resolves.toBeNull();
    },
  );

  it("fails closed when the credential lookup fails", async () => {
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: () => {
        throw new Error("Firestore unavailable");
      },
    });
    await expect(verifyApiKey(request())).resolves.toBeNull();
  });
});
