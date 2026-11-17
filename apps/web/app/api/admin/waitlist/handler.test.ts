// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createAdminWaitlistHandlers } from "./handler";
import { GET, POST } from "./route";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import {
  joinWaitlist,
  markWaitlistProject,
  updateMaking,
} from "@/waitlist/store";

const URL = "https://bp.test/api/admin/waitlist";
const quiet = { onJoined: async () => {}, onAdmitted: async () => {} };
const owner = { uid: "admin-1", email: "owner@example.com" };

async function setup() {
  const { db } = createFirestoreFixture();
  const store = (now: string) => ({
    db,
    now: new Date(now),
    notices: quiet,
    openedAt: "2026-11-18T05:00:00.000Z",
  });
  const first = await joinWaitlist(
    {
      uid: "u1",
      email: "first@example.com",
      source: "film",
      createdAt: "2026-11-19T00:00:00.000Z",
    },
    store("2026-11-19T00:00:00.000Z"),
  );
  await updateMaking(
    { uid: "u1", email: "first@example.com" },
    {
      makingLink: "https://first.example.com/",
      makingSentence: null,
      startingFresh: false,
      organization: "First Co",
    },
    store("2026-11-19T00:10:00.000Z"),
  );
  await markWaitlistProject("u1", store("2026-11-19T00:20:00.000Z"));
  const prior = await joinWaitlist(
    {
      uid: "u2",
      email: "prior@example.com",
      source: "direct",
      createdAt: "2026-02-01T00:00:00.000Z",
    },
    store("2026-11-20T00:00:00.000Z"),
  );
  const handlers = createAdminWaitlistHandlers({
    authenticate: async () => owner,
    limit: async () => null,
    listed: (email) => email === "prior@example.com",
    store: store("2026-11-21T00:00:00.000Z"),
  });
  return { handlers, first: first.entry, prior: prior.entry };
}

const post = <T>(body: T) =>
  new Request(URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("/api/admin/waitlist", () => {
  it("lists the line in order with everything the owner decides on", async () => {
    const { handlers, first, prior } = await setup();
    const response = await handlers.list(new Request(URL));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body.counts).toEqual({ waiting: 2, admitted: 0, removed: 0 });
    expect(body.line.map((row: { id: string }) => row.id)).toEqual([
      prior.id,
      first.id,
    ]);
    expect(body.line[1]).toEqual({
      id: first.id,
      email: "first@example.com",
      uid: "u1",
      status: "waiting",
      place: 2,
      joinedAt: "2026-11-19T00:00:00.000Z",
      source: "film",
      prior: null,
      makingLink: "https://first.example.com/",
      makingSentence: null,
      startingFresh: false,
      organization: "First Co",
      hasProject: true,
      projectAt: "2026-11-19T00:20:00.000Z",
      admittedAt: null,
      admittedBy: null,
      listed: false,
    });
    expect(body.line[0]).toMatchObject({
      place: 1,
      prior: { kind: "account" },
      listed: true,
    });
  });

  it("admits several by hand, records who did it, and undoes one", async () => {
    const { handlers, first, prior } = await setup();
    const admitted = await handlers.act(
      post({ action: "admit", ids: [first.id, prior.id] }),
    );
    expect(await admitted.json()).toEqual({
      changed: [first.id, prior.id],
      skipped: [],
    });
    const after = await (await handlers.list(new Request(URL))).json();
    expect(after.counts).toEqual({ waiting: 0, admitted: 2, removed: 0 });
    expect(after.admitted[0]).toMatchObject({
      status: "admitted",
      place: null,
      admittedBy: "owner@example.com",
    });

    const undone = await handlers.act(
      post({ action: "undo", ids: [first.id] }),
    );
    expect(await undone.json()).toEqual({ changed: [first.id], skipped: [] });
    const back = await (await handlers.list(new Request(URL))).json();
    expect(back.line).toHaveLength(1);
    expect(back.line[0]).toMatchObject({ id: first.id, place: 1 });
  });

  it("refuses a malformed action", async () => {
    const { handlers } = await setup();
    for (const body of [
      { action: "admit", ids: [] },
      { action: "admit", ids: ["not-an-id"] },
      { action: "promote", ids: ["a".repeat(64)] },
    ]) {
      expect((await handlers.act(post(body))).status).toBe(400);
    }
  });

  it("keeps anyone but an admin out", async () => {
    const outsider = createAdminWaitlistHandlers({
      authenticate: async () => null,
    });
    const response = await outsider.list(new Request(URL));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect((await GET(new Request(URL))).status).toBe(401);
    expect((await POST(post({ action: "admit", ids: [] }))).status).toBe(401);
  });
});
