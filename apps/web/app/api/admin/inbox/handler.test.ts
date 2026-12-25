import { describe, expect, it } from "vitest";

import type { EventSourceRecord } from "@/events/schema";
import { createEventSourceStore } from "@/events/sourceStore";
import type { InboxCandidate, InboxMessage } from "@/inbox/contracts";
import { createInboxStore } from "@/inbox/store";
import { agreeableJev } from "@/test/fakeJev";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { createAdminInboxHandlers } from "@/inbox/admin";

const NOW = new Date("2026-10-16T12:00:00Z");
const MESSAGE_ID = "a".repeat(64);

const draft: InboxCandidate["record"] = {
  id: "laser-cutting-basics-2026-10-24",
  name: "Laser Cutting Basics",
  eventFamily: "Lakeside Makers",
  type: "",
  status: "upcoming",
  dateOrCadence: "2026-10-24 10:00 AM to 12:00 PM",
  host: "Lakeside Makers",
  venue: "100 Example Street, Buffalo, NY",
  audience: "",
  sourceUrl: null,
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: "2026-10-24",
  isRecurring: false,
  feedId: null,
};

function candidate(id: string): InboxCandidate {
  return {
    id,
    record: { ...draft, id },
    evidence: {
      name: "Laser Cutting Basics",
      date: "Saturday, October 24, 2026",
    },
    needsReview: ["link"],
    possibleDuplicates: [],
    status: "pending",
    reviewedAt: null,
    reviewedBy: null,
    reviewReason: null,
  };
}

function message(overrides: Partial<InboxMessage> = {}): InboxMessage {
  return {
    id: MESSAGE_ID,
    resendEmailId: "email-1",
    route: {
      kind: "organization",
      organizationId: "organization:lakeside",
      organizationSlug: "lakeside-makers",
      organizationName: "Lakeside Makers",
    },
    subject: "October at the shop",
    senderDomain: "lakeside-makers.example",
    authentication: null,
    attachmentCount: 0,
    status: "in_review",
    extractionNote: null,
    content:
      "# October at the shop\n\n## Laser Cutting Basics\n\nSaturday, October 24, 2026",
    contentExpiresAt: "2026-11-15T12:00:00.000Z",
    candidates: [
      candidate("laser-cutting-basics-2026-10-24"),
      candidate("open-shop-2026-10-24"),
    ],
    receivedAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

function approved(
  id: string,
  changes: Partial<EventSourceRecord> = {},
): EventSourceRecord {
  return {
    ...draft,
    id,
    sourceUrl: "https://lakeside-makers.example/events",
    ...changes,
  };
}

async function harness(
  seeded: InboxMessage = message(),
  admin: { uid: string } | null = { uid: "admin-1" },
) {
  const fixture = createFirestoreFixture();
  const store = createInboxStore(fixture.db);
  await store.create(seeded);
  const events = createEventSourceStore(fixture.db);
  const handlers = createAdminInboxHandlers({
    authenticate: async () => admin,
    store,
    events,
    publishedIds: () => new Set(["already-published"]),
    published: () => [],
    jev: agreeableJev().run,
    now: () => NOW,
  });
  return { handlers, store, events };
}

function post(body: Parameters<typeof JSON.stringify>[0]): Request {
  return new Request(
    `https://buffaloprojects.com/api/admin/inbox/${MESSAGE_ID}`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: "Bearer t",
      },
      body: JSON.stringify(body),
    },
  );
}

describe("admin inbox review", () => {
  it("lists open messages for admins only", async () => {
    const { handlers } = await harness();
    const listed = await handlers.list(
      new Request("https://buffaloprojects.com/api/admin/inbox"),
    );
    expect((await listed.json()).messages).toHaveLength(1);

    const denied = await harness(message(), null);
    expect(
      (
        await denied.handlers.list(
          new Request("https://buffaloprojects.com/api/admin/inbox"),
        )
      ).status,
    ).toBe(401);
    expect(
      (await denied.handlers.act(post({ action: "extract" }), MESSAGE_ID))
        .status,
    ).toBe(403);
  });

  it("approves a candidate into eventRecords, credited to the organization", async () => {
    const { handlers, events, store } = await harness();
    const response = await handlers.act(
      post({
        decision: "approve",
        candidateId: "laser-cutting-basics-2026-10-24",
        reason: "Public workshop, registration link checked",
        record: approved("laser-cutting-basics-2026-10-24", {
          host: "Someone Else",
        }),
      }),
      MESSAGE_ID,
    );
    expect(response.status).toBe(200);
    const [saved] = await events.listEventRecords();
    expect(saved).toMatchObject({
      id: "laser-cutting-basics-2026-10-24",
      host: "Lakeside Makers",
      sourceUrl: "https://lakeside-makers.example/events",
      feedId: null,
    });
    const stored = await store.get(MESSAGE_ID);
    expect(stored?.status).toBe("in_review");
    expect(stored?.candidates[0]).toMatchObject({
      status: "approved",
      reviewedBy: "admin-1",
    });

    const again = await handlers.act(
      post({
        decision: "reject",
        candidateId: "laser-cutting-basics-2026-10-24",
        reason: "Changed my mind",
      }),
      MESSAGE_ID,
    );
    expect(again.status).toBe(409);
  });

  it("requires a public source link, a free id, and a reason", async () => {
    const { handlers, events } = await harness();
    const placeholder = await handlers.act(
      post({
        decision: "approve",
        candidateId: "laser-cutting-basics-2026-10-24",
        reason: "ok",
        record: approved("laser-cutting-basics-2026-10-24", {
          sourceUrl: "https://in.buffaloprojects.com/",
        }),
      }),
      MESSAGE_ID,
    );
    expect(placeholder.status).toBe(400);
    expect((await placeholder.json()).fieldErrors).toEqual({
      sourceUrl: "Link to the organizer's public page",
    });

    const taken = await handlers.act(
      post({
        decision: "approve",
        candidateId: "laser-cutting-basics-2026-10-24",
        reason: "ok",
        record: approved("already-published"),
      }),
      MESSAGE_ID,
    );
    expect(taken.status).toBe(409);

    const noReason = await handlers.act(
      post({
        decision: "reject",
        candidateId: "laser-cutting-basics-2026-10-24",
        reason: " ",
      }),
      MESSAGE_ID,
    );
    expect(noReason.status).toBe(400);
    expect(await events.listEventRecords()).toEqual([]);
  });

  it("requires a tip's real host", async () => {
    const { handlers } = await harness(
      message({
        route: { kind: "tip" },
        candidates: [candidate("laser-cutting-basics-2026-10-24")],
      }),
    );
    const response = await handlers.act(
      post({
        decision: "approve",
        candidateId: "laser-cutting-basics-2026-10-24",
        reason: "ok",
        record: approved("laser-cutting-basics-2026-10-24", {
          host: "Community tip",
        }),
      }),
      MESSAGE_ID,
    );
    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors).toEqual({
      host: "Name who hosts the event",
    });
  });

  it("rejects candidates and closes the message when none are pending", async () => {
    const { handlers, store, events } = await harness();
    for (const id of [
      "laser-cutting-basics-2026-10-24",
      "open-shop-2026-10-24",
    ]) {
      const response = await handlers.act(
        post({
          decision: "reject",
          candidateId: id,
          reason: "Not a public event",
        }),
        MESSAGE_ID,
      );
      expect(response.status).toBe(200);
    }
    expect((await store.get(MESSAGE_ID))?.status).toBe("closed");
    expect(await store.listOpen()).toEqual([]);
    expect(await events.listEventRecords()).toEqual([]);
  });

  it("extracts a pending message and opts a route out", async () => {
    const { handlers, store } = await harness(
      message({ status: "pending_extraction", candidates: [] }),
    );
    const extracted = await handlers.act(
      post({ action: "extract" }),
      MESSAGE_ID,
    );
    expect(extracted.status).toBe(200);
    expect((await extracted.json()).message.status).toBe("in_review");
    expect(
      (await handlers.act(post({ action: "extract" }), MESSAGE_ID)).status,
    ).toBe(409);

    const optedOut = await handlers.act(
      post({ action: "opt-out", reason: "Organizer asked to stop" }),
      MESSAGE_ID,
    );
    expect(optedOut.status).toBe(200);
    expect((await store.get(MESSAGE_ID))?.status).toBe("closed");
    expect(await store.isOptedOut("organization:organization:lakeside")).toBe(
      true,
    );
  });

  const shared = (overrides: Partial<InboxMessage> = {}) =>
    message({
      resendEmailId: `find:${MESSAGE_ID}`,
      senderDomain: null,
      route: {
        kind: "find",
        find: "funding",
        url: "https://fund.example.org/apply",
        note: null,
      },
      candidates: [],
      ...overrides,
    });
  const accept = { action: "accept", reason: "Open to Erie County" };

  it("marks a shared page accepted and publishes nothing", async () => {
    const { handlers, store, events } = await harness(shared());
    expect((await handlers.act(post(accept), MESSAGE_ID)).status).toBe(200);
    expect(await store.get(MESSAGE_ID)).toMatchObject({
      status: "closed",
      review: {
        outcome: "accepted",
        reason: "Open to Erie County",
        by: "admin-1",
      },
    });
    expect(await events.listEventRecords()).toEqual([]);
    expect((await handlers.act(post(accept), MESSAGE_ID)).status).toBe(409);
    await handlers.act(
      post({ action: "dismiss", reason: "Too late" }),
      MESSAGE_ID,
    );
    expect((await store.get(MESSAGE_ID))?.review?.outcome).toBe("accepted");
  });

  it("rejects a shared page, and can stop its whole site", async () => {
    const rejected = await harness(shared());
    await rejected.handlers.act(
      post({ action: "dismiss", reason: "Not in WNY" }),
      MESSAGE_ID,
    );
    expect(await rejected.store.get(MESSAGE_ID)).toMatchObject({
      status: "closed",
      review: { outcome: "rejected" },
    });
    expect(await rejected.store.isOptedOut("find:fund.example.org")).toBe(
      false,
    );

    const stopped = await harness(shared());
    await stopped.handlers.act(
      post({ action: "opt-out", reason: "They asked" }),
      MESSAGE_ID,
    );
    expect(await stopped.store.isOptedOut("find:fund.example.org")).toBe(true);
  });

  it("accepts only shared pages, and only once their events are decided", async () => {
    const newsletter = await harness();
    expect(
      (await newsletter.handlers.act(post(accept), MESSAGE_ID)).status,
    ).toBe(409);

    const event = await harness(
      shared({
        route: {
          kind: "find",
          find: "event",
          url: "https://lakeside-makers.example/events",
          note: null,
        },
        candidates: [candidate("laser-cutting-basics-2026-10-24")],
      }),
    );
    expect((await event.handlers.act(post(accept), MESSAGE_ID)).status).toBe(
      409,
    );
    const unnamed = await event.handlers.act(
      post({
        decision: "approve",
        candidateId: "laser-cutting-basics-2026-10-24",
        reason: "ok",
        record: approved("laser-cutting-basics-2026-10-24", {
          host: "Community tip",
        }),
      }),
      MESSAGE_ID,
    );
    expect(unnamed.status).toBe(400);
  });
});
