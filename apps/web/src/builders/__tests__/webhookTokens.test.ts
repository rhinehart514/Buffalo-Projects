import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  builderIdForWebhookToken,
  hasWebhookToken,
  mintWebhookToken,
} from "../webhookTokens";

import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

let fixture: ReturnType<typeof createFirestoreFixture>;

beforeEach(() => {
  fixture = createFirestoreFixture();
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: fixture.db.collection,
  });
});
afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
});

describe("Builder webhook credentials", () => {
  it("rejects other credential kinds even when their hash is stored", async () => {
    for (const token of ["bp_notawebhook", ""]) {
      fixture.seed("builders/owner", {
        status: "active",
        webhookTokenHash: createHash("sha256").update(token).digest("hex"),
      });
      expect(await builderIdForWebhookToken(token)).toBeNull();
    }
  });

  it("authenticates only the Builder whose stored hash matches", async () => {
    fixture.seed("builders/other", {
      status: "active",
      webhookTokenHash: createHash("sha256").update("wh_other").digest("hex"),
    });
    fixture.seed("builders/owner", { status: "active" });
    const token = await mintWebhookToken("owner");

    expect(token).toMatch(/^wh_[a-f0-9]{32}$/);
    expect(fixture.values.get("builders/owner")).toEqual({
      status: "active",
      webhookTokenHash: createHash("sha256").update(token).digest("hex"),
    });
    expect(await builderIdForWebhookToken(token)).toBe("owner");
    expect(await builderIdForWebhookToken("wh_other")).toBe("other");
    expect(await builderIdForWebhookToken(`${token}x`)).toBeNull();
  });

  it("rotates a credential without leaving the previous token usable", async () => {
    fixture.seed("builders/owner", { status: "active" });
    expect(await hasWebhookToken("owner")).toBe(false);
    const previous = await mintWebhookToken("owner");
    expect(await hasWebhookToken("owner")).toBe(true);
    const current = await mintWebhookToken("owner");

    expect(await builderIdForWebhookToken(previous)).toBeNull();
    expect(await builderIdForWebhookToken(current)).toBe("owner");
  });

  it("returns null for an unknown webhook token", async () => {
    expect(await builderIdForWebhookToken("wh_nobody")).toBeNull();
  });

  it.each(["suspended", "deleted", "disabled"])(
    "revokes authentication when the matching Builder becomes %s",
    async (status) => {
      fixture.seed("builders/owner", { status: "active" });
      const token = await mintWebhookToken("owner");
      expect(await builderIdForWebhookToken(token)).toBe("owner");
      await fixture.db.doc("builders/owner").update({ status });
      expect(await builderIdForWebhookToken(token)).toBeNull();
    },
  );
});
