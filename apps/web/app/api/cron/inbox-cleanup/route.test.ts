// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

import { GET } from "./route";

import { adminDb } from "@/services/firebaseAdmin";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});
it("requires the cron secret and reports a bounded cleanup result", async () => {
  const fixture = installAdminNetworkFixture(
    "cleanup-fixture",
    "fixture@example.org",
  );
  const id = "a".repeat(64);
  fixture.seed(`inboxMessages/${id}`, {
    id,
    resendEmailId: "synthetic-message",
    route: { kind: "tip" },
    subject: "Build night",
    senderDomain: "example.org",
    authentication: null,
    attachmentCount: 0,
    status: "closed",
    extractionNote: null,
    content: "Private email body",
    contentExpiresAt: "2020-01-01T00:00:00.000Z",
    candidates: [],
    receivedAt: "2019-12-01T00:00:00.000Z",
    updatedAt: "2019-12-01T00:00:00.000Z",
  });
  vi.stubEnv("CRON_SECRET", "cleanup-secret");
  const denied = await GET(
    new Request("https://example.org/api/cron/inbox-cleanup"),
  );
  expect(denied.status).toBe(401);
  expect(await denied.json()).toEqual({ error: "Unauthorized" });
  const allowed = await GET(
    new Request("https://example.org/api/cron/inbox-cleanup", {
      headers: { authorization: "Bearer cleanup-secret" },
    }),
  );
  expect(allowed.status).toBe(200);
  expect(await allowed.json()).toEqual({ ok: true, purged: 1 });
  expect(fixture.values.get(`inboxMessages/${id}`)?.content).toBeNull();
  expect(fixture.values.get(`inboxMessages/${id}`)?.subject).toBe(
    "Build night",
  );
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: () => {
      throw new Error("private backend failure");
    },
  });
  const unavailable = await GET(
    new Request("https://example.org/api/cron/inbox-cleanup", {
      headers: { authorization: "Bearer cleanup-secret" },
    }),
  );
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toEqual({
    error: "Inbox cleanup unavailable",
  });
});
