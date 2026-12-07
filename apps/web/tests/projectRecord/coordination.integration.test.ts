import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RecordRuleBroken } from "@/projectRecord/core";
import {
  actOnLoop,
  changeProjectMembers,
  createProject,
  createRun,
  listRuns,
  mintAgentKey,
  personGrant,
  readCrew,
  readInbox,
  readPortfolio,
  recordEvents,
  setAgentSkills,
  updateProject,
  verifyAgentKey,
} from "@/projectRecord/store";

/** People handing work to each other's agents, and one skill run across many projects. */

let db: Firestore;
const jo = personGrant("c-jo");
const nia = personGrant("c-nia");
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 7, 12, minutes));

beforeAll(() => {
  db = getFirestore(
    initializeApp({ projectId: "demo-buffalo-record" }, "record-coordination"),
  );
});
afterAll(async () => {
  await db.terminate();
});

async function sharedProject(name: string, groups: string[] = []) {
  const project = await createProject(
    db,
    jo,
    { name, line: "", status: "active" },
    at(0),
  );
  const joined = await changeProjectMembers(
    db,
    jo,
    project.id,
    { add: { "c-nia": "owner" } },
    at(0),
  );
  return groups.length
    ? updateProject(
        db,
        jo,
        project.id,
        { expectedRevision: joined.revision, groups },
        at(0),
      )
    : joined;
}

async function agentOf(holder: string, label: string) {
  const { token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record", "loops"], projectIds: null },
    at(0),
  );
  const grant = await verifyAgentKey(db, token, at(0));
  if (!grant) {
    throw new Error("key did not verify");
  }
  return grant;
}

describe("handoffs", () => {
  it("puts work handed to one person's agent in that agent's inbox only, and clears it when done", async () => {
    const project = await sharedProject("Handoff");
    const niaKoda = await agentOf("c-nia", "koda");
    const joGrid = await agentOf("c-jo", "grid");
    const [opened] = await recordEvents(
      db,
      jo,
      project.id,
      [{ clientId: "headers", kind: "task", title: "Add security headers" }],
      at(1),
    );
    const loopId = opened!.loopId!;
    await actOnLoop(
      db,
      jo,
      project.id,
      loopId,
      { action: "assign", to: { holderId: "c-nia", label: "koda" } },
      at(2),
    );
    expect((await readInbox(db, niaKoda, at(3))).map((i) => i.title)).toEqual([
      "Add security headers",
    ]);
    expect(await readInbox(db, joGrid, at(3))).toEqual([]);
    // Another agent can't take what was handed to koda.
    await expect(
      actOnLoop(
        db,
        joGrid,
        project.id,
        loopId,
        { action: "claim", minutes: 30 },
        at(4),
      ),
    ).rejects.toBeInstanceOf(RecordRuleBroken);
    // koda can close it at the default Report level: it was handed to it.
    await actOnLoop(
      db,
      niaKoda,
      project.id,
      loopId,
      { action: "close", outcome: "done", evidence: [] },
      at(5),
    );
    expect(await readInbox(db, niaKoda, at(6))).toEqual([]);
    const [row] = (await readPortfolio(db, jo, at(6))).filter(
      (r) => r.project.id === project.id,
    );
    expect(row?.state.flow.closed.at(-1)).toBe(1);
    expect(row?.trend.at(-1)).toMatchObject({ day: "2026-12-07", closed: 1 });
  });

  it("keeps an agent from setting its own ceiling or handing on work below Work", async () => {
    const project = await sharedProject("Ceiling");
    const niaKoda = await agentOf("c-nia", "koda");
    await expect(
      updateProject(
        db,
        { ...niaKoda, scopes: ["read", "record", "loops", "manage"] },
        project.id,
        {
          expectedRevision: project.revision,
          agents: { level: "act", people: {} },
        },
        at(1),
      ),
    ).rejects.toBeInstanceOf(RecordRuleBroken);
    const [opened] = await recordEvents(
      db,
      jo,
      project.id,
      [{ clientId: "t", kind: "task", title: "Ship pricing" }],
      at(2),
    );
    await expect(
      actOnLoop(
        db,
        niaKoda,
        project.id,
        opened!.loopId!,
        { action: "assign", to: { holderId: "c-jo", label: null } },
        at(3),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("skill runs", () => {
  it("hands one skill to one runner across a group, skipping what policy forbids", async () => {
    const web = await sharedProject("Web A", ["Web"]);
    const watched = await sharedProject("Web B", ["Web"]);
    await sharedProject("Hardware", ["Hardware"]);
    await updateProject(
      db,
      jo,
      watched.id,
      {
        expectedRevision: watched.revision,
        agents: { level: "watch", people: {} },
      },
      at(1),
    );
    const runner = await agentOf("c-nia", "auditor");
    await setAgentSkills(
      db,
      runner,
      [
        {
          name: "seo",
          description: "Audit a site",
          hash: "0123456789ab",
          posts: [],
        },
      ],
      at(1),
    );
    const run = await createRun(
      db,
      jo,
      {
        skill: "seo",
        runner: { holderId: "c-nia", label: "auditor" },
        target: { group: "Web" },
        every: "day",
        clientId: "seo-web",
      },
      at(2),
    );
    expect(Object.keys(run.items).sort()).toEqual([web.id, watched.id].sort());
    expect(run.items[watched.id]).toEqual({
      skipped: "Agents may only watch here",
    });
    const inbox = await readInbox(db, runner, at(3));
    expect(inbox.map((i) => [i.projectName, i.run?.skill])).toEqual([
      ["Web A", "seo"],
    ]);
    // Asking again with the same clientId is the same run.
    const again = await createRun(
      db,
      jo,
      {
        skill: "seo",
        runner: { holderId: "c-nia", label: "auditor" },
        target: { group: "Web" },
        every: "day",
        clientId: "seo-web",
      },
      at(4),
    );
    expect(again.id).toBe(run.id);
    // A day later the schedule sends one repeat, once, however many look.
    const tomorrow = new Date(at(2).getTime() + 86_400_000 + 60_000);
    await Promise.all([
      listRuns(db, jo, tomorrow),
      listRuns(db, nia, tomorrow),
      readInbox(db, runner, tomorrow),
    ]);
    const runs = await listRuns(db, jo, tomorrow);
    expect(runs.filter((v) => v.run.scheduleId === run.id)).toHaveLength(1);
    const crew = await readCrew(db, jo);
    expect(crew.agents.find((a) => a.label === "auditor")).toMatchObject({
      holderId: "c-nia",
      skills: [{ name: "seo" }],
    });
    expect(
      crew.agents.find((a) => a.label === "auditor")?.queued,
    ).toBeGreaterThanOrEqual(2);
  });
});
