import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  projectCardsOpen,
  readPublicCard,
  removeCard,
  saveCard,
} from "@/projectRecord/cards";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import { forkProject, readLineage } from "@/projectRecord/lineage";
import { readProjectReadings } from "@/projectRecord/readings";
import {
  attachSource,
  changeBrief,
  changeProjectMembers,
  createProject,
  deleteProject,
  listEvents,
  loadProject,
  personGrant,
  readBrief,
  readProjectSources,
  recordEvents,
  sourceAdapterGrant,
  updateProject,
} from "@/projectRecord/store";

/**
 * Back burner, fork and cards against a real Firestore: the back burner is a
 * person's move and keeps the record; a fork keeps the owners' notes and a
 * link both ways, never sources, evidence or members; a card is reachable only
 * with PROJECT_CARDS_OPEN=1 and names no person.
 */

let db: Firestore;
const ada = personGrant("lc-ada");
const ben = personGrant("lc-ben");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 14, 12, minutes));
const agentOf = (uid: string): ActorGrant => ({
  actor: { kind: "agent", keyId: "lck1", holderId: uid, label: "koda" },
  principalId: uid,
  scopes: ["read", "record", "sources", "manage"],
  projectIds: null,
});

beforeAll(async () => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-lifecycle"),
  );
  // Ada signed in with GitHub: repositories under her login are hers, so
  // what they show counts on a card.
  await db.collection("users").doc("lc-ada").set({ githubLogin: "lc-ada" });
});
afterEach(() => vi.unstubAllEnvs());
afterAll(async () => {
  await db.terminate();
});

async function rejected(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(RecordRuleBroken);
  await expect(work).rejects.toMatchObject({ code });
}

/** A project with a note, a repo and a commit the repo wrote itself. */
async function madeProject(name: string) {
  const project = await createProject(
    db,
    ada,
    { name, line: "Traps that text you", status: "active" },
    at(0),
  );
  await changeBrief(
    db,
    ada,
    project.id,
    {
      op: "write",
      section: "problem",
      text: "Barns lose feed to rats",
      expectedVersion: 1,
    },
    at(1),
  );
  const repo = await attachSource(
    db,
    ada,
    project.id,
    {
      kind: "repo",
      ref: `github.com/lc-ada/${name.toLowerCase()}-${project.id.slice(0, 6)}`,
      countsPublicly: true,
    },
    at(2),
  );
  await recordEvents(
    db,
    sourceAdapterGrant("lc-ada", project.id, repo.id, "github"),
    project.id,
    [
      {
        clientId: `commit-${project.id}`,
        kind: "commit",
        title: "First trap firmware",
        sourceId: repo.id,
        at: at(3).toISOString(),
      },
    ],
    at(3),
  );
  return loadProject(db, project.id);
}

describe("the back burner", () => {
  it("is a person's move that keeps the record, and says so in the readings", async () => {
    const project = await madeProject("Burner");
    await rejected(
      updateProject(
        db,
        agentOf("lc-ada"),
        project.id,
        { expectedRevision: project.revision, status: "paused" },
        at(5),
      ),
      "forbidden",
    );
    const moved = await updateProject(
      db,
      ada,
      project.id,
      { expectedRevision: project.revision, status: "paused" },
      at(5),
    );
    expect(moved.status).toBe("paused");
    // An agent still reads it, and its evidence is all still there.
    const readings = await readProjectReadings(
      db,
      agentOf("lc-ada"),
      project.id,
      at(6),
    );
    expect(readings.backBurner).toBe(true);
    expect(readings.focus).toBe(
      "On the back burner: its sources aren’t read nightly.",
    );
    expect(
      readings.skeleton[0]?.slots.find((s) => s.id === "commits")?.filled,
    ).toBe(true);
    const back = await updateProject(
      db,
      ada,
      project.id,
      { expectedRevision: moved.revision, status: "active" },
      at(7),
    );
    expect(back.status).toBe("active");
  });
});

describe("forking", () => {
  it("copies the owners' notes and nothing else, and links both ways", async () => {
    const parent = await madeProject("Trapline");
    await changeProjectMembers(
      db,
      ada,
      parent.id,
      { add: { "lc-ben": "viewer" } },
      at(4),
    );
    const fork = await forkProject(
      db,
      ada,
      parent.id,
      { name: "Trapline for barns", clientId: "fork-1" },
      at(10),
    );
    expect(fork.name).toBe("Trapline for barns");
    expect(fork.line).toBe("Traps that text you");
    expect(fork.memberIds).toEqual(["lc-ada"]);
    expect(fork.brief.lines.map((l) => l.text)).toEqual([
      "Barns lose feed to rats",
    ]);
    // Forking again with the same id returns the first.
    expect(
      (await forkProject(db, ada, parent.id, { clientId: "fork-1" }, at(11)))
        .id,
    ).toBe(fork.id);

    const read = await readBrief(db, ada, fork.id, at(12));
    expect(read.sources).toEqual([]);
    expect(read.state.stage).toBe("idea");
    const { sources } = await readProjectSources(db, ada, fork.id);
    expect(sources).toEqual([]);
    const { events } = await listEvents(db, ada, fork.id, { limit: 50 });
    expect(events.map((e) => e.kind)).toEqual(["project"]);
    expect(events[0]?.title).toBe("Forked from another project");

    expect(await readLineage(db, ada, fork.id)).toEqual({
      from: { id: parent.id, name: "Trapline", at: at(10).toISOString() },
      forks: [],
    });
    expect((await readLineage(db, ada, parent.id)).forks).toEqual([
      { id: fork.id, name: "Trapline for barns", at: at(10).toISOString() },
    ]);
    // Ben is on the parent but not the fork: he never learns it exists.
    expect((await readLineage(db, ben, parent.id)).forks).toEqual([]);
  });

  it("is an owner's act, never a viewer's or a key's", async () => {
    const parent = await madeProject("Owned");
    await changeProjectMembers(
      db,
      ada,
      parent.id,
      { add: { "lc-ben": "viewer" } },
      at(4),
    );
    await rejected(forkProject(db, ben, parent.id, {}, at(5)), "forbidden");
    await rejected(
      forkProject(db, agentOf("lc-ada"), parent.id, {}, at(5)),
      "forbidden",
    );
    await rejected(
      forkProject(db, personGrant("lc-sol"), parent.id, {}, at(5)),
      "not-found",
    );
  });

  it("drops the link when either end is deleted", async () => {
    const parent = await madeProject("Gone");
    const fork = await forkProject(db, ada, parent.id, {}, at(10));
    await deleteProject(db, ada, parent.id);
    expect(await readLineage(db, ada, fork.id)).toEqual({
      from: null,
      forks: [],
    });
    const left = await db
      .collection(RECORD_COLLECTIONS.lineage)
      .where("parentId", "==", parent.id)
      .get();
    expect(left.size).toBe(0);
  });
});

describe("cards", () => {
  it("are unreachable with the gate off, even when one is stored", async () => {
    vi.stubEnv("PROJECT_CARDS_OPEN", "1");
    const project = await madeProject("Carded");
    const card = await saveCard(
      db,
      ada,
      project.id,
      { line: "Traps that text you", charts: ["days"] },
      at(10),
    );
    vi.stubEnv("PROJECT_CARDS_OPEN", "");
    expect(projectCardsOpen()).toBe(false);
    expect(await readPublicCard(db, card.id, at(11))).toBeNull();
    await rejected(
      saveCard(db, ada, project.id, { line: "x", charts: [] }, at(11)),
      "not-found",
    );
  });

  it("show only the owner's line, Stage and picked charts, and come down at once", async () => {
    vi.stubEnv("PROJECT_CARDS_OPEN", "1");
    const project = await madeProject("Shown");
    await rejected(
      saveCard(
        db,
        agentOf("lc-ada"),
        project.id,
        { line: "x", charts: [] },
        at(10),
      ),
      "forbidden",
    );
    const card = await saveCard(
      db,
      ada,
      project.id,
      { line: "Traps that text you", charts: ["days", "when"] },
      at(10),
    );
    const shown = await readPublicCard(db, card.id, at(11));
    expect(shown).toMatchObject({
      name: "Shown",
      line: "Traps that text you",
      stage: "building",
    });
    expect(shown?.charts.map((c) => c.key)).toEqual(["days", "when"]);
    expect(JSON.stringify(shown)).not.toMatch(/lc-ada/u);
    // Changing it keeps its address.
    const again = await saveCard(
      db,
      ada,
      project.id,
      { line: "Rat traps", charts: [] },
      at(12),
    );
    expect(again.id).toBe(card.id);
    await removeCard(db, ada, project.id);
    expect(await readPublicCard(db, card.id, at(13))).toBeNull();
  });

  it("go with their project", async () => {
    vi.stubEnv("PROJECT_CARDS_OPEN", "1");
    const project = await madeProject("Deleted");
    const card = await saveCard(
      db,
      ada,
      project.id,
      { line: "x", charts: [] },
      at(10),
    );
    await deleteProject(db, ada, project.id);
    expect(
      (await db.collection(RECORD_COLLECTIONS.cards).doc(card.id).get()).exists,
    ).toBe(false);
  });
});
