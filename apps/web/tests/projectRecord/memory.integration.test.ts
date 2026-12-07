import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  attachSource,
  changeProjectMembers,
  createProject,
  findProjectBySource,
  markSeen,
  personGrant,
  readBrief,
  readFeed,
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
    await markSeen(db, ana, project.id, at(1));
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
    await markSeen(db, ana, project.id, at(5));
    expect(
      (await readBrief(db, ana, project.id, at(6))).seen?.newByOthers,
    ).toBe(0);
    expect((await readBrief(db, ben, project.id, at(6))).seen?.at).toBeNull();
  });

  it("searches decisions across every project a founder is on, and nowhere else", async () => {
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
    const items = await readFeed(db, ana, {
      kinds: ["decision"],
      query: "stripe",
      limit: 20,
    });
    expect(items.map((i) => i.project.name)).toEqual(["Feed B", "Feed A"]);
  });

  it("publishes only what a person picks, only kinds that may be public, never from a key", async () => {
    const project = await createProject(
      db,
      ana,
      { name: "Public", line: "", status: "active" },
      at(0),
    );
    const [release, finding] = await recordEvents(
      db,
      ana,
      project.id,
      [
        { clientId: "r", kind: "release", title: "v1 is out" },
        { clientId: "f", kind: "finding", title: "Bug in checkout" },
      ],
      at(1),
    );
    expect(
      await setPublished(
        db,
        ana,
        project.id,
        [release!.id, finding!.id],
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
