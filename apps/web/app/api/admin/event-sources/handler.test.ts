import { describe, expect, it } from "vitest";

import type { EventSourceSubmission } from "@/events/sourceContracts";
import { createEventSourceStore } from "@/events/sourceStore";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { createAdminEventSourceHandlers } from "./handler";

const pending: EventSourceSubmission = {
  feed: {
    id: "source-abc123",
    organization: "One Organization",
    format: "page",
    url: "https://org.example.org/events",
    allowedHosts: ["org.example.org"],
    scope: "wny-or-online",
    relevance: "all",
    defaults: { eventFamily: "One Organization", type: "", audience: "" },
  },
  organizationId: "organization:one",
  submittedUrl: "https://org.example.org/events",
  submittedBy: "person:operator",
  detectedVia: "AI reads the page.",
  previewEventCount: null,
  screening: null,
  status: "pending",
  createdAt: "2026-09-24T12:00:00.000Z",
  updatedAt: "2026-09-24T12:00:00.000Z",
  reviewedAt: null,
  reviewedBy: null,
  reviewReason: null,
};

async function harness(admin: { uid: string } | null = { uid: "admin-1" }) {
  const store = createEventSourceStore(createFirestoreFixture().db);
  await store.submit(pending);
  const handlers = createAdminEventSourceHandlers({
    authenticate: async () => admin,
    store,
    now: () => new Date("2026-09-25T12:00:00Z"),
  });
  return { handlers, store };
}

function review(body: { decision: string; reason?: string }): Request {
  return new Request("https://buffaloprojects.com/api/admin/event-sources/x", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("admin event source review", () => {
  it("lists pending sources and approves one into the refresh registry", async () => {
    const { handlers, store } = await harness();
    const listed = await handlers.list(
      new Request("https://buffaloprojects.com/api/admin/event-sources"),
    );
    expect((await listed.json()).sources).toEqual([pending]);

    const response = await handlers.review(
      review({ decision: "approve", reason: "Official events page" }),
      "source-abc123",
    );
    expect(response.status).toBe(200);
    expect((await response.json()).source).toMatchObject({
      status: "approved",
      reviewedBy: "admin-1",
      reviewReason: "Official events page",
    });
    expect(await store.listApprovedFeeds()).toEqual([pending.feed]);

    const again = await handlers.review(
      review({ decision: "reject", reason: "Changed my mind" }),
      "source-abc123",
    );
    expect(again.status).toBe(409);
  });

  it("requires a reason, a known source, and an admin", async () => {
    const { handlers } = await harness();
    expect(
      (await handlers.review(review({ decision: "approve" }), "source-abc123"))
        .status,
    ).toBe(400);
    expect(
      (
        await handlers.review(
          review({ decision: "approve", reason: "ok" }),
          "source-missing",
        )
      ).status,
    ).toBe(404);

    const outsider = await harness(null);
    expect(
      (await outsider.handlers.list(new Request("https://x.test"))).status,
    ).toBe(401);
    expect(
      (
        await outsider.handlers.review(
          review({ decision: "approve", reason: "ok" }),
          "source-abc123",
        )
      ).status,
    ).toBe(401);
  });
});
