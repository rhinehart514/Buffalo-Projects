import type { RecordProject } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { scopeKey } from "./handoffRules";
import { forkProject } from "./lineage";
import { readSharedProject } from "./publicRead";
import {
  attachSource,
  changeBrief,
  changeProjectMembers,
  createProject,
  deleteProject,
  listEvents,
  personGrant,
  readBrief,
  readChanges,
  recordEvents,
  setPublished,
} from "./store";

import { saidBy } from "@/profile/public/record/words";
import { createFirestoreFixture } from "@/test/firestoreFixture";

// What a project's own people keep to themselves stays with them: a private
// fork's name, a note they took out, a private source, and everything about a
// project once it is deleted.

const at = (minute: number) => new Date(Date.UTC(2027, 0, 1, 12, minute));
const ana = personGrant("ana");
const ben = personGrant("ben");

const start = (db: Firestore, name: string) =>
  createProject(db, ana, { name, line: "", status: "active" }, at(0));

/** Everything Ben reads of a project: its timeline, its page and what changed. */
async function timeline(db: Firestore, project: Pick<RecordProject, "id">) {
  const [events, brief, changes] = await Promise.all([
    listEvents(db, ben, project.id, { limit: 50 }),
    readBrief(db, ben, project.id, at(30)),
    readChanges(db, ben, project.id, {
      since: `${at(-10).toISOString()}~0`,
      limit: 50,
      now: at(30),
    }),
  ]);
  return JSON.stringify([events, brief, changes]);
}

describe("a project's timeline", () => {
  it("never names a private fork, or the project one came from", async () => {
    const { db } = createFirestoreFixture();
    const parent = await start(db, "Hot sauce");
    await changeProjectMembers(
      db,
      ana,
      parent.id,
      { add: { ben: "owner" } },
      at(1),
    );
    const fork = await forkProject(
      db,
      ana,
      parent.id,
      { name: "Secret mustard" },
      at(2),
    );
    const read = await timeline(db, parent);
    expect(read).toContain("Forked into a new project");
    expect(read).not.toContain("Secret mustard");

    await changeProjectMembers(
      db,
      ana,
      fork.id,
      { add: { ben: "owner" } },
      at(3),
    );
    expect(
      JSON.stringify(await listEvents(db, ben, fork.id, { limit: 50 })),
    ).not.toContain("Hot sauce");
  });

  it("never quotes the owners' notes, kept or taken out", async () => {
    const { db } = createFirestoreFixture();
    const project = await start(db, "Hot sauce");
    const write = (text: string, expectedVersion: number, lineId?: string) =>
      changeBrief(
        db,
        ana,
        project.id,
        {
          op: "write",
          section: "problem",
          text,
          expectedVersion,
          ...(lineId && { lineId }),
        },
        at(1),
      );
    const noted = await write("My boss at the plant can't know", 1);
    await write("", 2, noted.brief.lines[0]!.id);
    await changeProjectMembers(
      db,
      ana,
      project.id,
      { add: { ben: "owner" } },
      at(2),
    );
    expect(await timeline(db, project)).not.toContain("the plant");
  });

  it("hides what lines already stored quoted", async () => {
    const { db, values, seed } = createFirestoreFixture();
    const project = await start(db, "Hot sauce");
    await changeProjectMembers(
      db,
      ana,
      project.id,
      { add: { ben: "owner" } },
      at(1),
    );
    const base = `projectRecords/${project.id}/${RECORD_COLLECTIONS.events}`;
    const [like] = [...values].flatMap(([path, data]) =>
      path.startsWith(base) ? [data] : [],
    );
    for (const [id, title] of [
      ["e1", "Forked into Secret mustard"],
      ["e2", "Forked from Secret mustard"],
      ["e3", "Brief: Secret mustard"],
      ["e4", "Removed: Secret mustard"],
    ]) {
      seed(`${base}/${id}`, { ...like, id, title });
    }
    expect(await timeline(db, project)).not.toContain("Secret mustard");
  });
});

describe("a project opened by its link", () => {
  it("says a published line's words and nothing about a source kept private", async () => {
    const { db } = createFirestoreFixture();
    await db.collection("builders").doc("ana").set({
      name: "Ana",
      handle: "ana",
      email: "ana@example.test",
      privacy: "public",
    });
    await db.collection("handleIndex").doc("ana").set({ uid: "ana" });
    const project = await start(db, "Hot sauce");
    const source = (ref: string, countsPublicly: boolean) =>
      attachSource(
        db,
        ana,
        project.id,
        { kind: "repo", ref, countsPublicly },
        at(1),
      );
    const secret = await source("https://gitlab.com/ana/secret-recipe", false);
    const open = await source("https://gitlab.com/ana/label-maker", true);
    const note = (clientId: string, sourceId: string, url?: string) => ({
      clientId,
      kind: "decision" as const,
      title: `Chose ${clientId}`,
      sourceId,
      ...(url && { url }),
    });
    const made = await recordEvents(
      db,
      ana,
      project.id,
      [
        note("peppers", secret.id),
        note("jars", secret.id, `${secret.url}/commit/1`),
        note("labels", open.id),
      ],
      at(2),
    );
    await setPublished(
      db,
      ana,
      project.id,
      made.map((one) => one.id),
      true,
      at(3),
    );
    const shared = await readSharedProject(
      db,
      { projectId: project.id, ownerUid: "ana" },
      at(4),
    );
    const lines = shared!.project.lines;
    expect(lines.map((line) => line.title).sort()).toEqual([
      "Chose jars",
      "Chose labels",
      "Chose peppers",
    ]);
    expect(JSON.stringify(shared)).not.toContain("secret-recipe");
    // Never "added by hand" when a source said it.
    expect(
      Object.fromEntries(lines.map((line) => [line.title, saidBy(line)])),
    ).toMatchObject({
      "Chose jars": "From a source that isn’t shown",
      "Chose peppers": "From a source that isn’t shown",
    });
    expect(
      lines.find((line) => line.title === "Chose labels")?.source?.label,
    ).toContain("label-maker");
  });
});

describe("a deleted project", () => {
  it("leaves nothing that names it or says what was in it", async () => {
    const { db, values, seed } = createFirestoreFixture();
    const parent = await start(db, "Hot sauce");
    const fork = await forkProject(
      db,
      ana,
      parent.id,
      { name: "Secret mustard" },
      at(1),
    );
    const scope = scopeKey({ kind: "project", id: fork.id });
    const projectId = fork.id;
    const what = { projectId, ask: "Call the jar supplier" };
    seed("recordDelivered/d1", { ...what, holderId: "ana" });
    seed("recordHandoffRuleAsks/a1", what);
    seed(`recordHandoffRules/${scope}`, { scope: { kind: "project" } });
    seed("recordHandoffRoutes/r1", { scopeKey: scope });
    seed(`recordHandoffRuleRuns/${projectId}`, { day: "2027-01-01" });
    seed(`teamValues/t_c_${projectId}`, { ...what, teamId: "t" });
    seed("teamAsks/h1", what);
    // The same of another project stays.
    const other = { projectId: parent.id };
    seed("recordDelivered/d2", { ...other, holderId: "ana" });
    seed("recordHandoffRoutes/r2", {
      scopeKey: scopeKey({ kind: "project", id: parent.id }),
    });
    seed(`teamValues/t_c_${parent.id}`, other);

    await deleteProject(db, ana, projectId);
    const left = [...values].filter(
      ([path, data]) =>
        path.includes(projectId) || JSON.stringify(data).includes(projectId),
    );
    expect(left).toEqual([]);
    const events = await listEvents(db, ana, parent.id, { limit: 50 });
    expect(events.events.map((event) => event.title).join()).not.toContain(
      "Forked",
    );
    for (const path of [
      "recordDelivered/d2",
      "recordHandoffRoutes/r2",
      `teamValues/t_c_${parent.id}`,
    ]) {
      expect(values.has(path), path).toBe(true);
    }
  });
});
