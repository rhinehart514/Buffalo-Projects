import { describe, expect, it } from "vitest";

import { InboxMessageSchema } from "./contracts";
import { createHostRequestHandler } from "./hostRequestHandler";
import {
  approvedPersonHost,
  hostMessageId,
  hostRequestMessage,
  hostRequestSchema,
  hostRequestState,
  type HostRequest,
} from "./hostRequests";
import {
  createHostRequestStore,
  type HostRequestStore,
} from "./hostRequestStore";

import { EventSourceRecordSchema } from "@/events/schema";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-11-18T20:00:00.000Z");
const REQUEST: HostRequest = {
  title: "Hardware hack night",
  description: "Bring something half-broken.",
  hostName: "Dana Reyes",
  startsAt: "2026-11-24T18:00:00-05:00",
  endsAt: null,
  venue: "The usual spot",
  lineup: { slotMinutes: 3 },
  url: null,
};

describe("a person's request to host an event", () => {
  it("is an Inbox message waiting for review, with the person's name as host", () => {
    const message = hostRequestMessage(
      REQUEST,
      { uid: "uid-dana", eventId: "hosted-abc123abc123" },
      NOW,
    );
    expect(InboxMessageSchema.safeParse(message).success).toBe(true);
    expect(message.id).toBe(hostMessageId("hosted-abc123abc123"));
    expect(message.route).toEqual({
      kind: "person",
      uid: "uid-dana",
      name: "Dana Reyes",
    });
    const candidate = message.candidates[0]!;
    expect(candidate.status).toBe("pending");
    expect(EventSourceRecordSchema.safeParse(candidate.record).success).toBe(
      true,
    );
    expect(candidate.record).toMatchObject({
      id: "hosted-abc123abc123",
      host: "Dana Reyes",
      sourceUrl: "https://buffaloprojects.com/events/hosted-abc123abc123",
      dateOrCadence: "2026-11-24 6:00 PM",
    });
    // The uid never rides on the record that would be published.
    expect(JSON.stringify(candidate.record)).not.toContain("uid-dana");
    expect(hostRequestState(message)).toMatchObject({
      status: "waiting",
      name: "Hardware hack night",
    });
  });

  it("needs a sign-up: a lineup here or a link", () => {
    expect(
      hostRequestSchema.safeParse({ ...REQUEST, lineup: null }).success,
    ).toBe(false);
    expect(
      hostRequestSchema.safeParse({
        ...REQUEST,
        lineup: null,
        url: "https://lu.ma/hack",
      }).success,
    ).toBe(true);
    expect(
      hostRequestSchema.safeParse({ ...REQUEST, url: "http://x.example" })
        .success,
    ).toBe(false);
  });

  it("names its host for the lineup only once approved", () => {
    const message = hostRequestMessage(
      REQUEST,
      { uid: "uid-dana", eventId: "hosted-abc123abc123" },
      NOW,
    );
    expect(approvedPersonHost(message, "hosted-abc123abc123")).toBeNull();
    const approved = {
      ...message,
      candidates: message.candidates.map((candidate) => ({
        ...candidate,
        status: "approved" as const,
      })),
    };
    expect(approvedPersonHost(approved, "hosted-abc123abc123")).toEqual({
      uid: "uid-dana",
      lineup: {
        slotMinutes: 3,
        startsAt: REQUEST.startsAt,
        endsAt: null,
      },
    });
    expect(approvedPersonHost(approved, "hosted-other")).toBeNull();
    const declined = {
      ...message,
      candidates: message.candidates.map((candidate) => ({
        ...candidate,
        status: "rejected" as const,
        reviewReason: "Not a public event",
      })),
    };
    expect(hostRequestState(declined)).toMatchObject({
      status: "declined",
      note: "Not a public event",
    });
  });
});

describe("/api/events/host", () => {
  function setup(uid: string | null) {
    const saved: unknown[] = [];
    const store: HostRequestStore = {
      submit: async (message) => {
        saved.push(message);
        return true;
      },
      mine: async () => [],
      personHost: async () => null,
    };
    const handler = createHostRequestHandler({
      authenticate: async () => uid,
      limit: async () => null,
      store,
      now: () => NOW,
      onProject: async (who, projectId) =>
        who === "uid-dana" && projectId === "snowline",
    });
    return { handler, saved };
  }

  const post = (body: string) =>
    new Request("https://buffaloprojects.com/api/events/host", {
      method: "POST",
      body,
    });

  it("asks a signed-out person to sign in and saves nothing", async () => {
    const { handler, saved } = setup(null);
    const response = await handler.POST(post(JSON.stringify(REQUEST)));
    expect(response.status).toBe(401);
    expect(saved).toHaveLength(0);
  });

  it("puts a signed-in person's event in the review queue", async () => {
    const { handler, saved } = setup("uid-dana");
    const response = await handler.POST(post(JSON.stringify(REQUEST)));
    expect(response.status).toBe(201);
    expect(saved).toHaveLength(1);
  });

  it("hosts for a project only when the person is on it, and keeps the project private to the request", async () => {
    const { handler, saved } = setup("uid-dana");
    const forOther = await handler.POST(
      post(JSON.stringify({ ...REQUEST, projectId: "someone-elses" })),
    );
    expect(forOther.status).toBe(403);
    const forOwn = await handler.POST(
      post(JSON.stringify({ ...REQUEST, projectId: "snowline" })),
    );
    expect(forOwn.status).toBe(201);
    expect(saved).toHaveLength(1);
    const message = InboxMessageSchema.parse(saved[0]);
    expect(message.candidates[0]?.forProject).toBe("snowline");
    expect(hostRequestState(message)).toMatchObject({
      projectId: "snowline",
      venue: REQUEST.venue,
      startsAt: REQUEST.startsAt,
    });
  });

  it("refuses what doesn't read and stops at the account's budget", async () => {
    const { handler } = setup("uid-dana");
    expect((await handler.POST(post("{"))).status).toBe(400);
    const limited = createHostRequestHandler({
      authenticate: async () => "uid-dana",
      limit: async () => Response.json({ error: "Slow down" }, { status: 429 }),
      store: {
        submit: async () => true,
        mine: async () => [],
        personHost: async () => null,
      },
      now: () => NOW,
      onProject: async () => false,
    });
    expect((await limited.POST(post(JSON.stringify(REQUEST)))).status).toBe(
      429,
    );
  });
});

describe("the host request store", () => {
  it("submits once, lists the person's own requests and names an approved host", async () => {
    const { db } = createFirestoreFixture();
    const store = createHostRequestStore(db);
    const message = hostRequestMessage(
      REQUEST,
      { uid: "uid-dana", eventId: "hosted-abc123abc123" },
      NOW,
    );
    expect(await store.submit(message)).toBe(true);
    expect(await store.submit(message)).toBe(false);
    expect(await store.mine("uid-dana")).toEqual([
      expect.objectContaining({
        status: "waiting",
        eventId: "hosted-abc123abc123",
      }),
    ]);
    expect(await store.mine("uid-sam")).toEqual([]);
    expect(await store.personHost("hosted-abc123abc123")).toBeNull();
    expect(await store.personHost("posted-other")).toBeNull();
    await db
      .collection("inboxMessages")
      .doc(message.id)
      .set({
        ...message,
        candidates: message.candidates.map((candidate) => ({
          ...candidate,
          status: "approved",
        })),
      });
    expect(await store.personHost("hosted-abc123abc123")).toMatchObject({
      uid: "uid-dana",
    });
  });
});
