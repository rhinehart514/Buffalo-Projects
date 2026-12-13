import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  attachSource,
  changeProjectMembers,
  child,
  createProject,
  findProjectBySource,
  listEvents,
  personGrant,
  readBrief,
  readChanges,
  readPortfolio,
  readSeen,
  RECORD_COLLECTIONS,
  recordEvents,
  setPublished,
  systemGrant,
} from "@/projectRecord/store";

/** Shared memory: what each person missed, what the portfolio decided, what is public. */

let db: Firestore;
const ana = personGrant("m-ana");
const ben = personGrant("m-ben");
const outsider = personGrant("m-out");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 6, 12, minutes));

/**
 * When a person last looked at a project, as stored. Nothing has written it
 * since the 12/10 cleanup (#357) cut the seen route; cursors stored before
 * then are still read by the brief and by notices.
 */
const lookedAt = (
  store: Firestore,
  uid: string,
  projectId: string,
  when: Date,
) =>
  child(store, projectId, RECORD_COLLECTIONS.cursors, uid).set({
    seenAt: when.toISOString(),
  });

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-memory"),
  );
});
afterAll(async () => {
  await db.terminate();
});

describe("shared memory", () => {
  it("tells each founder what others did since they last looked, and nothing they did themselves", async () => {
    const project = await createProject(
      db,
      ana,
      { name: "Since", line: "", status: "active" },
      at(0),
    );
    await changeProjectMembers(
      db,
      ana,
      project.id,
      { add: { "m-ben": "owner" } },
      at(0),
    );
    await lookedAt(db, "m-ana", project.id, at(1));
    await recordEvents(
      db,
      ana,
      project.id,
      [{ clientId: "mine", kind: "note", title: "My own note" }],
      at(2),
    );
    await recordEvents(
      db,
      ben,
      project.id,
      [{ clientId: "his", kind: "decision", title: "Ship v2 Friday" }],
      at(3),
    );
    const brief = await readBrief(db, ana, project.id, at(4));
    expect(brief.seen).toEqual({ at: at(1).toISOString(), newByOthers: 1 });
    await lookedAt(db, "m-ana", project.id, at(5));
    expect(
      (await readBrief(db, ana, project.id, at(6))).seen?.newByOthers,
    ).toBe(0);
    expect((await readBrief(db, ben, project.id, at(6))).seen?.at).toBeNull();
  });

  it("finds decisions across every project a founder is on, and nowhere else", async () => {
    const a = await createProject(
      db,
      ana,
      { name: "Feed A", line: "", status: "active" },
      at(0),
    );
    const b = await createProject(
      db,
      ana,
      { name: "Feed B", line: "", status: "active" },
      at(0),
    );
    const hidden = await createProject(
      db,
      outsider,
      { name: "Not yours", line: "", status: "active" },
      at(0),
    );
    await recordEvents(
      db,
      ana,
      a.id,
      [
        {
          clientId: "d",
          kind: "decision",
          title: "Use Stripe for pricing pilots",
        },
      ],
      at(1),
    );
    await recordEvents(
      db,
      ana,
      b.id,
      [
        {
          clientId: "d",
          kind: "decision",
          title: "Stripe test mode off before launch",
        },
      ],
      at(2),
    );
    await recordEvents(
      db,
      outsider,
      hidden.id,
      [{ clientId: "d", kind: "decision", title: "Stripe secret plan" }],
      at(3),
    );
    // An agent's way across: buffalo.project with no id, then each project's events.
    const reached = (await readPortfolio(db, ana, at(4))).map(
      (row) => row.project.id,
    );
    expect(reached).toEqual(expect.arrayContaining([a.id, b.id]));
    expect(reached).not.toContain(hidden.id);
    const decided = (
      await Promise.all(
        reached.map(
          async (id) => (await listEvents(db, ana, id, { limit: 100 })).events,
        ),
      )
    )
      .flat()
      .filter((event) => event.kind === "decision")
      .map((event) => event.title);
    expect(decided).toEqual(
      expect.arrayContaining([
        "Use Stripe for pricing pilots",
        "Stripe test mode off before launch",
      ]),
    );
    expect(decided).not.toContain("Stripe secret plan");
    // The outsider's decision is there, and none of its reads open to Ana.
    expect(
      (await listEvents(db, outsider, hidden.id, { limit: 100 })).events.map(
        (event) => event.title,
      ),
    ).toContain("Stripe secret plan");
    for (const read of [
      () => readBrief(db, ana, hidden.id, at(4)),
      () => listEvents(db, ana, hidden.id, { limit: 100 }),
      () =>
        readChanges(db, ana, hidden.id, {
          since: undefined,
          limit: 100,
          now: at(4),
        }),
    ]) {
      await expect(read()).rejects.toMatchObject({ code: "not-found" });
    }
  });

  it("publishes only what a person picks, only kinds that may be public, never from a key", async () => {
    const project = await createProject(
      db,
      ana,
      { name: "Public", line: "", status: "active" },
      at(0),
    );
    const [release, applied] = await recordEvents(
      db,
      ana,
      project.id,
      [
        { clientId: "r", kind: "release", title: "v1 is out" },
        {
          clientId: "s",
          kind: "submission",
          title: "Applied to a grant",
          data: { programId: "a-grant" },
        },
      ],
      at(1),
    );
    expect(
      await setPublished(
        db,
        ana,
        project.id,
        [release!.id, applied!.id],
        true,
        at(2),
      ),
    ).toBe(1);
    const key = {
      ...systemGrant("sync", "m-ana"),
      actor: {
        kind: "agent" as const,
        keyId: "k1",
        holderId: "m-ana",
        label: "k",
      },
    };
    await expect(
      setPublished(db, key, project.id, [release!.id], false, at(3)),
    ).rejects.toMatchObject({ code: "forbidden" });
    const brief = await readBrief(db, ana, project.id, at(4));
    expect(brief.recent.filter((e) => e.published).map((e) => e.title)).toEqual(
      ["v1 is out"],
    );
  });

  it("finds a project by any spelling of its source, but only for people on it", async () => {
    const project = await createProject(
      db,
      ana,
      { name: "Lookup", line: "", status: "active" },
      at(0),
    );
    await attachSource(
      db,
      ana,
      project.id,
      {
        kind: "tool",
        ref: "automation-grid/lookup-demo",
        countsPublicly: false,
      },
      at(1),
    );
    expect(
      (
        await findProjectBySource(
          db,
          ana,
          "tool",
          "Automation-Grid/Lookup-Demo",
        )
      )?.project.id,
    ).toBe(project.id);
    expect(
      await findProjectBySource(
        db,
        outsider,
        "tool",
        "automation-grid/lookup-demo",
      ),
    ).toBeNull();
  });

  it("shows a fixed check in the portfolio at once, not after the cache lapses", async () => {
    const project = await createProject(
      db,
      ana,
      { name: "Fresh", line: "", status: "active" },
      at(0),
    );
    const nightly = systemGrant("nightly", "m-ana");
    const smoke = (clientId: string, result: "pass" | "fail", minute: number) =>
      recordEvents(
        db,
        nightly,
        project.id,
        [
          {
            clientId,
            kind: "check",
            title: `Smoke: ${result}`,
            data: { name: "smoke", result },
          },
        ],
        at(minute),
      );
    await smoke("c1", "fail", 1);
    const before = await readPortfolio(db, ana, at(2));
    expect(
      before.find((row) => row.project.id === project.id)?.state.failingChecks,
    ).toHaveLength(1);
    await smoke("c2", "pass", 3);
    const after = await readPortfolio(db, ana, at(3));
    expect(
      after.find((row) => row.project.id === project.id)?.state.failingChecks,
    ).toEqual([]);
  });

  it("reads through the app's lazy Firestore proxy, not only a plain client", async () => {
    // The app hands the store a Proxy that answers no `in` checks (it resolves
    // Firestore on first use); a read path that duck-types it breaks in production.
    const lazy = new Proxy(db, { has: () => false });
    const project = await createProject(
      lazy,
      ana,
      { name: "Proxied", line: "", status: "active" },
      at(0),
    );
    await recordEvents(
      lazy,
      ana,
      project.id,
      [{ clientId: "n", kind: "note", title: "Through the proxy" }],
      at(1),
    );
    await lookedAt(lazy, "m-ana", project.id, at(2));
    const brief = await readBrief(lazy, ana, project.id, at(3));
    expect(brief.recent.map((e) => e.title)).toContain("Through the proxy");
    expect(brief.seen?.at).toBe(at(2).toISOString());
    // Notices read the same cursor in a batch (getAll) through the proxy.
    expect(await readSeen(lazy, ana, [project.id])).toEqual({
      [project.id]: at(2).toISOString(),
    });
  });

  it("creates a project once per caller id, and never across holders", async () => {
    const first = await createProject(
      db,
      ana,
      {
        clientId: "grid-rodentradar",
        name: "RodentRadar",
        line: "",
        status: "active",
      },
      at(0),
    );
    const retry = await createProject(
      db,
      ana,
      {
        clientId: "grid-rodentradar",
        name: "RodentRadar",
        line: "",
        status: "active",
      },
      at(1),
    );
    const theirs = await createProject(
      db,
      outsider,
      {
        clientId: "grid-rodentradar",
        name: "Squatter",
        line: "",
        status: "active",
      },
      at(1),
    );
    expect(retry.id).toBe(first.id);
    expect(theirs.id).not.toBe(first.id);
  });

  it("lets an import create a project with a stable id exactly once", async () => {
    const importer = systemGrant("import", "m-ana");
    const first = await createProject(
      db,
      importer,
      { id: "legacyStable1", name: "Legacy", line: "", status: "active" },
      at(0),
    );
    const again = await createProject(
      db,
      importer,
      { id: "legacyStable1", name: "Renamed?", line: "", status: "paused" },
      at(1),
    );
    expect(again).toEqual(first);
  });
});
