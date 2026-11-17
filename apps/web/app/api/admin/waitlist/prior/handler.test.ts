// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { createAdminPriorHandlers } from "./handler";
import { POST } from "./route";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import { joinWaitlist, listWaitlist } from "@/waitlist/store";

const URL = "https://bp.test/api/admin/waitlist/prior";
const quiet = { onJoined: async () => {}, onAdmitted: async () => {} };
const OPENED = "2026-11-18T05:00:00.000Z";

const sources = {
  accounts: [
    {
      uid: "acct-1",
      email: "maker@example.com",
      emailVerified: true,
      createdAt: "2026-03-01T00:00:00.000Z",
    },
    {
      uid: "acct-2",
      email: "already@example.com",
      emailVerified: true,
      createdAt: "2026-04-01T00:00:00.000Z",
    },
    {
      uid: "acct-3",
      email: "owner@example.com",
      emailVerified: true,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      uid: "acct-4",
      email: "unverified@example.com",
      emailVerified: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      uid: "acct-5",
      email: "late@example.com",
      emailVerified: true,
      createdAt: "2026-11-19T00:00:00.000Z",
    },
  ],
  requests: [
    { email: "asked@example.com", createdAt: "2026-02-01T00:00:00.000Z" },
    // Same person as an account: one entry, the earlier arrival.
    { email: "Maker@example.com", createdAt: "2026-02-15T00:00:00.000Z" },
  ],
};

async function setup() {
  const { db } = createFirestoreFixture();
  const store = {
    db,
    now: new Date("2026-11-20T00:00:00.000Z"),
    notices: quiet,
    openedAt: OPENED,
  };
  // Already on the line before the seed runs, with an answer that must survive.
  await joinWaitlist(
    {
      uid: "acct-2",
      email: "already@example.com",
      source: "film",
      createdAt: "2026-04-01T00:00:00.000Z",
    },
    { ...store, now: new Date("2026-11-19T00:00:00.000Z") },
  );
  const sendNotice = vi.fn(async () => {});
  const handlers = createAdminPriorHandlers({
    authenticate: async () => ({ uid: "admin-1" }),
    limit: async () => null,
    listed: (email) => email === "owner@example.com",
    sources: async () => sources,
    store: {
      ...store,
      notices: { onJoined: sendNotice, onAdmitted: sendNotice },
    },
  });
  return { db, store, handlers, sendNotice };
}

const post = <T>(body: T) =>
  new Request(URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("/api/admin/waitlist/prior", () => {
  it("counts who would be added and writes nothing", async () => {
    const { handlers, store } = await setup();
    const response = await handlers.seed(post({}));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      mode: "preview",
      accounts: 1,
      earlyAccess: 1,
      alreadyInLine: 1,
      listed: 1,
    });
    const preview = await handlers.seed(post({ confirm: false }));
    expect((await preview.json()).mode).toBe("preview");
    expect(await listWaitlist(store)).toHaveLength(1);
  });

  it("writes only on the confirmed call, keeps who is already there, and sends nothing", async () => {
    const { handlers, store, sendNotice } = await setup();
    const response = await handlers.seed(post({ confirm: true }));
    expect(await response.json()).toEqual({
      mode: "written",
      written: 2,
      kept: 1,
    });
    const line = await listWaitlist(store);
    const byEmail = new Map(line.map((entry) => [entry.email, entry]));
    expect([...byEmail.keys()].sort()).toEqual([
      "already@example.com",
      "asked@example.com",
      "maker@example.com",
    ]);
    expect(byEmail.get("maker@example.com")).toMatchObject({
      uid: "acct-1",
      source: "early-access",
      prior: { kind: "early-access", since: "2026-02-15T00:00:00.000Z" },
    });
    expect(byEmail.get("asked@example.com")).toMatchObject({
      uid: null,
      source: "early-access",
    });
    // The person already on the line is left exactly as they joined.
    expect(byEmail.get("already@example.com")).toMatchObject({
      source: "film",
      joinedAt: "2026-11-19T00:00:00.000Z",
    });
    expect(sendNotice).not.toHaveBeenCalled();

    // Running it again adds nobody.
    const again = await handlers.seed(post({ confirm: true }));
    expect(await again.json()).toEqual({
      mode: "written",
      written: 0,
      kept: 3,
    });
    const preview = await handlers.seed(post({}));
    expect(await preview.json()).toMatchObject({
      accounts: 0,
      earlyAccess: 0,
      alreadyInLine: 3,
    });
  });

  it("refuses a body it does not know", async () => {
    const { handlers } = await setup();
    expect((await handlers.seed(post({ confirm: "yes" }))).status).toBe(400);
    expect((await handlers.seed(post({ go: true }))).status).toBe(400);
  });

  it("keeps anyone but an admin out, and reads nothing for them", async () => {
    const sourcesRead = vi.fn(async () => sources);
    const outsider = createAdminPriorHandlers({
      authenticate: async () => null,
      sources: sourcesRead,
    });
    const response = await outsider.seed(post({ confirm: true }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(sourcesRead).not.toHaveBeenCalled();
    expect((await POST(post({ confirm: true }))).status).toBe(401);
  });
});
