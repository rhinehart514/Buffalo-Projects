import { initializeApp } from "firebase-admin/app";
import {
  getFirestore,
  Timestamp,
  type CollectionReference,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { readLegacyInput } from "@/projectRecord/legacy";
import {
  applyMigration,
  planMigration,
  rollbackMigration,
  unsortedProjectId,
  verifyMigration,
  type MigrationPlan,
} from "@/projectRecord/migrate";
import {
  changeProjectMembers,
  listEvents,
  personGrant,
  readBrief,
  recordEvents,
  updateProject,
} from "@/projectRecord/store";

/**
 * The legacy migration against a real emulator, on a synthetic dataset shaped
 * like production: one person with two accounts, a co-owner, a collaborator,
 * a placeholder, a job title saved as a project, one repo on two projects,
 * a private repo known only to the Grid, 40 work entries, checks keyed by
 * repo and hand-offs in every status.
 */

let db: Firestore;
const now = new Date(Date.UTC(2026, 11, 6, 12, 0));
const day = (n: number) => Timestamp.fromDate(new Date(Date.UTC(2026, 10, n)));
const iso = (n: number) => new Date(Date.UTC(2026, 10, n)).toISOString();

const ANA = "mg-ana";
const ANA2 = "mg-ana2";
const BEN = "mg-ben";
const GUEST = "mg-guest";
const RADAR_REPO = "mg-ana/rodent-radar";

const legacy: [string, DocumentData][] = [];
const put = (path: string, data: DocumentData) => legacy.push([path, data]);

function seedDataset() {
  put(`builders/${ANA}/projects/p-radar`, {
    title: "Rodent Radar",
    description: "Maps rat sightings across Buffalo",
    githubRepoUrl: `https://github.com/${RADAR_REPO}`,
    projectUrl: "https://rodentradar.example",
    coOwnerIds: [BEN],
    collaboratorIds: [GUEST],
    privacy: "public",
    createdAt: day(1),
  });
  put(`builders/${ANA}/projects/p-placeholder`, { title: "My Project" });
  put(`builders/${ANA}/projects/p-role`, {
    title: "Product Engineer - Client Web Systems",
  });
  // Private repo: the project has no URL, only the Grid knows the repo.
  put(`builders/${ANA}/projects/p-secret`, { title: "Secret Thing" });
  put(`builders/${ANA2}/projects/p-radar2`, {
    title: "Rodent Radar (old account)",
    githubRepoUrl: RADAR_REPO,
  });
  put(`builders/${ANA2}/projects/p-kiln`, {
    title: "Kiln",
    githubRepoUrl: "https://github.com/mg-ana2/kiln",
  });
  put(`builders/${ANA}/projectImport/state`, {
    login: "mg-ana",
    projects: [
      { fullName: RADAR_REPO, liveUrl: "https://rodentradar.example" },
      { fullName: "mg-ana/secret-thing", liveUrl: null, private: true },
    ],
    linked: [{ fullName: "mg-ana/loose-ends", liveUrl: null }],
    workProjectIds: {
      [RADAR_REPO]: "p-radar",
      "mg-ana/secret-thing": "p-secret",
    },
  });

  let n = 0;
  const entry = (uid: string, data: DocumentData) => {
    n += 1;
    put(`builders/${uid}/workEntries/w${String(n).padStart(2, "0")}`, {
      builderId: uid,
      visibility: n % 3 === 0 ? "private" : "public",
      dateKey: "2026-11-02",
      occurredAt: day(1 + (n % 28)),
      createdAt: day(1 + (n % 28)),
      ...data,
    });
  };
  const github = (repo: string, sha: string) => ({
    githubData: {
      repoName: repo,
      repoUrl: `https://github.com/${repo}`,
      sha,
      message: "msg",
    },
  });
  entry(ANA, {
    source: "manual",
    projectId: "p-radar",
    title: "Talked to landlord 0",
    annotation: "They want a weekly map",
  });
  for (let i = 1; i < 6; i++) {
    entry(ANA, {
      source: "manual",
      projectId: "p-radar",
      title: `Talked to landlord ${i}`,
    });
  }
  for (let i = 0; i < 4; i++) {
    entry(ANA, { source: "cli", projectId: "p-secret", title: `CLI ${i}` });
  }
  for (let i = 0; i < 6; i++) {
    entry(ANA, {
      source: "github_commit",
      title: `Commit ${i}`,
      ...github(RADAR_REPO, `abc${i}`),
    });
  }
  entry(ANA, {
    source: "github_release",
    title: "v1.0",
    ...github(RADAR_REPO, "rel1"),
  });
  for (let i = 0; i < 10; i++) {
    entry(ANA, { source: "agent", title: `Agent log ${i}` });
  }
  for (let i = 0; i < 3; i++) {
    entry(ANA, {
      source: "mcp",
      projectId: "p-placeholder",
      title: `MCP ${i}`,
    });
  }
  for (let i = 0; i < 4; i++) {
    entry(ANA2, { source: "manual", projectId: "p-kiln", title: `Kiln ${i}` });
  }
  // Commits to a repo that lives on a project this account does not own.
  for (let i = 0; i < 3; i++) {
    entry(ANA2, {
      source: "github_commit",
      title: `Old commit ${i}`,
      ...github(RADAR_REPO, `old${i}`),
    });
  }
  for (let i = 0; i < 2; i++) {
    entry(ANA2, { source: "agent", projectId: "p-radar2", title: `Old ${i}` });
  }
  entry(ANA2, { source: "manual", projectId: "deleted", title: "Lost" });

  const check = (uid: string, id: string, data: DocumentData) =>
    put(`builders/${uid}/projectChecks/${id}`, {
      simulated: false,
      runAt: iso(20),
      detail: "",
      history: [],
      ...data,
    });
  check(ANA, "c1", {
    repo: RADAR_REPO,
    analysis: "buyers",
    verdict: "50% buy",
    tone: "yes",
    simulated: true,
    detail: "Half of simulated landlords would pay.",
  });
  check(ANA, "c2", {
    repo: RADAR_REPO,
    analysis: "smoke",
    verdict: "Failing",
    tone: "no",
  });
  check(ANA, "c3", {
    repo: "mg-ana/secret-thing",
    analysis: "smoke",
    verdict: "OK",
    tone: "yes",
  });
  check(ANA2, "c4", {
    repo: "mg-ana2/kiln",
    analysis: "board",
    verdict: "Fund if",
    tone: "if",
  });
  check(ANA2, "c5", {
    repo: "mg-ana2/orphan",
    analysis: "smoke",
    verdict: "Failing",
    tone: "no",
  });

  const handoff = (uid: string, id: string, repo: string, status: string) => {
    const doc: DocumentData = {
      id,
      repo,
      kind: "fix",
      title: `Fix ${id}`,
      brief: "Steps an agent can follow",
      status,
      createdAt: iso(10),
    };
    if (status === "done") {
      doc["result"] = { summary: "Fixed it", finishedAt: iso(12) };
    }
    put(`builders/${uid}/handoffs/${id}`, doc);
  };
  handoff(ANA, "h-queued", RADAR_REPO, "queued");
  handoff(ANA, "h-claimed", "mg-ana/secret-thing", "claimed");
  handoff(ANA, "h-done", RADAR_REPO, "done");
  handoff(ANA, "h-failed", RADAR_REPO, "failed");
  handoff(ANA, "h-cancelled", RADAR_REPO, "cancelled");
  handoff(ANA2, "h-done2", "mg-ana2/kiln", "done");
}

/** Every document in the database, by path, split into legacy and record. */
async function dump() {
  const legacySide = new Map<string, string>();
  const record = new Map<string, string>();
  const walk = async (collections: CollectionReference[]) => {
    for (const collection of collections) {
      for (const ref of await collection.listDocuments()) {
        const snap = await ref.get();
        if (snap.exists) {
          (ref.path.startsWith("builders/") ? legacySide : record).set(
            ref.path,
            JSON.stringify(snap.data()),
          );
        }
        await walk(await ref.listCollections());
      }
    }
  };
  await walk(await db.listCollections());
  return { legacy: legacySide, record };
}

async function plan(): Promise<MigrationPlan> {
  return planMigration(await readLegacyInput(db), { archive: [] }, now);
}

let legacyBefore: Map<string, string>;
let legacyInput: Awaited<ReturnType<typeof readLegacyInput>>;
let clean: Map<string, string>;
let cleanWrites = 0;

beforeAll(async () => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-migration"),
  );
  await fetch(
    `http://${process.env["FIRESTORE_EMULATOR_HOST"]}/emulator/v1/projects/demo-buffalo-record/databases/(default)/documents`,
    { method: "DELETE" },
  );
  seedDataset();
  const writer = db.bulkWriter();
  for (const [path, data] of legacy) {
    void writer.set(db.doc(path), data);
  }
  await writer.close();
  legacyBefore = (await dump()).legacy;
  legacyInput = await readLegacyInput(db);
});
afterAll(async () => {
  await db.terminate();
});

describe("legacy migration", () => {
  it("balances, writes every planned row once, and a second run writes nothing", async () => {
    const p = await plan();
    expect(p.balanced).toBe(true);
    expect(p.backfill.ledger.workEntries).toEqual({
      mapped: 26,
      unattached: 10 + 3 + 1,
      skipped: 0,
      "needs-person": 0,
    });
    expect(p.backfill.ledger.handoffs.skipped).toBe(1);

    const first = await applyMigration(db, p, now);
    expect(first).toMatchObject({ interrupted: false, problems: [] });
    expect(first.writes).toBeGreaterThan(0);
    cleanWrites = first.writes;
    const ledger = await verifyMigration(db, p);
    expect(ledger.balanced).toBe(true);
    expect(ledger.rows["workEntries.unattached"]).toEqual({
      planned: 14,
      written: 14,
    });
    expect(ledger.rows["handoffs.closed"]).toEqual({ planned: 2, written: 2 });
    // Two flagged projects, a repo and its site left on the other project,
    // one loose Grid repo.
    expect(ledger.rows.questions).toEqual({ planned: 5, written: 5 });
    expect(ledger.rows["projects.unsorted"]).toEqual({
      planned: 2,
      written: 2,
    });
    clean = (await dump()).record;

    const second = await applyMigration(db, await plan(), now);
    expect(second).toEqual({ writes: 0, interrupted: false, problems: [] });
    const after = await dump();
    expect(after.record).toEqual(clean);
    expect(after.legacy).toEqual(legacyBefore);
  });

  it("publishes nothing", () => {
    const events = [...clean].filter(([path]) =>
      /\/recordEvents\//u.test(path),
    );
    expect(events.length).toBeGreaterThan(40);
    expect(events.every(([, json]) => json.includes('"published":false'))).toBe(
      true,
    );
    const projects = [...clean].filter(([path]) =>
      /^projectRecords\/[^/]+$/u.test(path),
    );
    expect(projects).toHaveLength(8);
    expect(
      projects.every(([, json]) => json.includes('"visibility":"private"')),
    ).toBe(true);
  });

  it("puts every row where a person finds it, attributed to where it came from", async () => {
    const radar = await readBrief(db, personGrant(BEN), "p-radar", now);
    expect(radar.project.members).toEqual({
      [ANA]: "owner",
      [BEN]: "owner",
      [GUEST]: "viewer",
    });
    expect(radar.project.line).toBe("Maps rat sightings across Buffalo");
    expect(radar.sources.map((s) => s.key).sort()).toEqual([
      "repo:github.com/mg-ana/rodent-radar",
      "site:rodentradar.example",
    ]);
    const repo = radar.sources.find((s) => s.kind === "repo")!;
    const events = (
      await listEvents(db, personGrant(GUEST), "p-radar", { limit: 200 })
    ).events;
    const commits = events.filter((e) => e.kind === "commit");
    expect(commits).toHaveLength(6);
    expect(
      commits.every(
        (e) =>
          e.actor.kind === "source" &&
          e.actor.sourceId === repo.id &&
          e.sourceId === repo.id,
      ),
    ).toBe(true);
    expect(events.filter((e) => e.kind === "release")).toHaveLength(1);
    const notes = events.filter(
      (e) => e.kind === "note" && e.actor.kind === "person",
    );
    expect(notes.filter((e) => e.title.startsWith("Talked"))).toHaveLength(6);
    expect(notes.find((e) => e.title === "Talked to landlord 0")!.body).toBe(
      "They want a weekly map",
    );
    const checks = events.filter((e) => e.kind === "check");
    expect(
      checks
        .map((e) => e.data)
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
    ).toEqual([
      { name: "buyers", result: "pass", simulated: true },
      { name: "smoke", result: "fail", simulated: false },
    ]);
    expect(radar.state.failingChecks.map((c) => c.name)).toEqual(["smoke"]);
    // Queued and failed stay open, done closed, cancelled never came over.
    expect(radar.openLoops.map((l) => l.title).sort()).toEqual([
      "Fix h-failed",
      "Fix h-queued",
    ]);
    expect(events.some((e) => e.title === "Done: Fix h-done")).toBe(true);
    expect(events.some((e) => e.title.includes("h-cancelled"))).toBe(false);

    // The private repo arrives through the Grid tie alone.
    const secret = await readBrief(db, personGrant(ANA), "p-secret", now);
    expect(secret.sources.map((s) => s.key)).toEqual([
      "repo:github.com/mg-ana/secret-thing",
    ]);
    expect(secret.openLoops.map((l) => l.title)).toEqual(["Fix h-claimed"]);

    const unsorted = await listEvents(
      db,
      personGrant(ANA),
      unsortedProjectId(ANA),
      { limit: 200 },
    );
    const agentNotes = unsorted.events.filter(
      (e) => e.actor.kind === "agent" && e.actor.label === "Account key",
    );
    expect(agentNotes).toHaveLength(10);
    const unsorted2 = await readBrief(
      db,
      personGrant(ANA2),
      unsortedProjectId(ANA2),
      now,
    );
    expect(unsorted2.project.name).toBe("Unsorted activity");
    expect(unsorted2.project.memberIds).toEqual([ANA2]);
    // ana2's commits to ana's repo stay with ana2, and still say where they came from.
    const old = (
      await listEvents(db, personGrant(ANA2), unsortedProjectId(ANA2), {
        limit: 200,
      })
    ).events;
    expect(old.filter((e) => e.kind === "commit")).toHaveLength(3);
    expect(old.filter((e) => e.kind === "check")).toHaveLength(1);
    expect(old.some((e) => e.title === "Lost")).toBe(true);
    await expect(
      readBrief(db, personGrant(BEN), unsortedProjectId(ANA), now),
    ).rejects.toThrow("Project is unavailable");
  });

  it("asks a person instead of deciding placeholders, job titles, shared repos and loose Grid repos", async () => {
    const asks = async (uid: string, projectId: string) =>
      (await readBrief(db, personGrant(uid), projectId, now)).openLoops
        .filter((l) => l.kind === "question" && l.needs === "person")
        .map((l) => l.title);
    expect(await asks(ANA, "p-placeholder")).toEqual([
      "Archive or rename this project?",
    ]);
    expect(await asks(ANA, "p-role")).toEqual([
      "Archive or rename this project?",
    ]);
    expect((await asks(ANA2, "p-radar2")).sort()).toEqual([
      "Does github.com/mg-ana/rodent-radar belong to this project?",
      "Does rodentradar.example belong to this project?",
    ]);
    expect(await asks(ANA, unsortedProjectId(ANA))).toEqual([
      "Which project is mg-ana/loose-ends?",
    ]);
    const old = await readBrief(db, personGrant(ANA2), "p-radar2", now);
    expect(old.sources).toEqual([]);
  });

  it("archives a flagged project only when a decision says so", () => {
    const decided = planMigration(
      legacyInput,
      { archive: ["p-placeholder"] },
      now,
    );
    const step = decided.steps.find((s) => s.id === "p-placeholder")!;
    expect(step.archive).toBe(true);
    expect(step.events.some((e) => e.input.kind === "question")).toBe(false);
  });

  it("rolls back only what it wrote and leaves legacy records alone", async () => {
    const result = await rollbackMigration(db, await plan());
    expect(result.kept).toEqual([]);
    expect(result.deleted).toBe(8);
    const after = await dump();
    expect(after.record.size).toBe(0);
    expect(after.legacy).toEqual(legacyBefore);
  });

  it("finishes an interrupted run to exactly the state of a clean one", async () => {
    const p = await plan();
    const half = await applyMigration(db, p, now, {
      budget: Math.floor(cleanWrites / 2),
    });
    expect(half.interrupted).toBe(true);
    expect((await verifyMigration(db, p)).balanced).toBe(false);
    const rest = await applyMigration(db, await plan(), now);
    expect(rest.interrupted).toBe(false);
    expect(half.writes + rest.writes).toBe(cleanWrites);
    expect((await verifyMigration(db, p)).balanced).toBe(true);
    const after = await dump();
    expect(after.record).toEqual(clean);
    expect(after.legacy).toEqual(legacyBefore);
  });

  it("keeps a project someone added to after the move when rolling back", async () => {
    await recordEvents(
      db,
      personGrant(ANA2),
      "p-kiln",
      [{ clientId: "after-move", kind: "note", title: "New since the move" }],
      now,
    );
    const result = await rollbackMigration(db, await plan());
    expect(result.kept).toEqual([
      { id: "p-kiln", reason: "changed by someone since the move" },
    ]);
    expect(result.deleted).toBe(7);
    const after = await dump();
    expect(
      [...after.record.keys()].every(
        (path) =>
          path.includes("p-kiln") || path.startsWith("recordSourceKeys/"),
      ),
    ).toBe(true);
    expect(after.legacy).toEqual(legacyBefore);
  });

  it("never undoes an owner on a rerun: removed people stay removed, unarchived stays active", async () => {
    const decisions = { archive: ["p-placeholder"] };
    const decided = () => planMigration(legacyInput, decisions, now);
    expect((await applyMigration(db, decided(), now)).interrupted).toBe(false);
    const read = async (id: string) =>
      z
        .object({
          members: z.record(z.string(), z.string()),
          status: z.string(),
          revision: z.number(),
        })
        .parse((await db.doc(`projectRecords/${id}`).get()).data());

    expect((await read("p-radar")).members[GUEST]).toBe("viewer");
    await changeProjectMembers(
      db,
      personGrant(ANA),
      "p-radar",
      { remove: [GUEST] },
      now,
    );
    const placeholder = await read("p-placeholder");
    expect(placeholder.status).toBe("archived");
    await updateProject(
      db,
      personGrant(ANA),
      "p-placeholder",
      { expectedRevision: placeholder.revision, status: "active" },
      now,
    );

    await applyMigration(db, decided(), now);
    expect((await read("p-radar")).members[GUEST]).toBeUndefined();
    expect((await read("p-placeholder")).status).toBe("active");
  });
});
