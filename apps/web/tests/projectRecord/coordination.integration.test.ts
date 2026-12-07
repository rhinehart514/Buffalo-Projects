import { initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RecordRuleBroken } from "@/projectRecord/core";
import {
  actOnLoop,
  changeBrief,
  changeProjectMembers,
  createProject,
  createRun,
  listRuns,
  mintAgentKey,
  personGrant,
  readCrew,
  readInbox,
  readBrief,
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
  // Schedules repeat only for people the project record is open to.
  process.env["PROJECT_RECORD_BUILDER_IDS"] = "c-jo,c-nia";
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
    // koda can close it: it was handed to it.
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

  it("keeps an agent from changing status or the brief, from a person's unhanded work, and from an old brief", async () => {
    const project = await sharedProject("Ceiling");
    const niaKoda = await agentOf("c-nia", "koda");
    const manager = {
      ...niaKoda,
      scopes: ["read", "record", "loops", "manage"] as const,
    };
    await expect(
      updateProject(
        db,
        { ...manager, scopes: [...manager.scopes] },
        project.id,
        { expectedRevision: project.revision, status: "paused" },
        at(1),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      changeBrief(
        db,
        { ...manager, scopes: [...manager.scopes] },
        project.id,
        { op: "boundary", surface: "money", setting: "free" },
        at(1),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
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
        { action: "claim", minutes: 30 },
        at(3),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    // A person changes the brief; an agent still on the old one is turned away.
    const written = await changeBrief(
      db,
      jo,
      project.id,
      { op: "write", section: "problem", text: "Pricing confuses people" },
      at(4),
    );
    expect(written.brief.version).toBe(2);
    await expect(
      recordEvents(
        db,
        { ...niaKoda, briefVersion: 1 },
        project.id,
        [{ clientId: "n", kind: "note", title: "Saw it" }],
        at(5),
      ),
    ).rejects.toMatchObject({ code: "conflict" });
    await recordEvents(
      db,
      { ...niaKoda, briefVersion: 2 },
      project.id,
      [{ clientId: "n", kind: "note", title: "Saw it" }],
      at(5),
    );
  });

  it("lets agents propose lines a person accepts, ask before crossing a line, and never ask for what's Never", async () => {
    const project = await sharedProject("Asks");
    const niaKoda = await agentOf("c-nia", "koda");
    const proposed = await changeBrief(
      db,
      niaKoda,
      project.id,
      {
        op: "propose",
        section: "who",
        text: "Carers of older parents",
        reason: "Three interviews",
      },
      at(1),
    );
    expect(proposed.brief.version).toBe(1);
    const line = proposed.brief.lines[0]!;
    const accepted = await changeBrief(
      db,
      jo,
      project.id,
      { op: "accept", lineId: line.id },
      at(2),
    );
    expect(accepted.brief).toMatchObject({
      version: 2,
      lines: [{ state: "kept", text: "Carers of older parents" }],
    });
    // Users are Never at every stage by default: nothing to ask.
    await expect(
      recordEvents(
        db,
        niaKoda,
        project.id,
        [
          {
            clientId: "u",
            kind: "request",
            title: "Email every user",
            data: { surface: "users" },
          },
        ],
        at(3),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    const [asked] = await recordEvents(
      db,
      niaKoda,
      project.id,
      [
        {
          clientId: "o",
          kind: "request",
          title: "Email the pilot family about the new dispenser",
          data: {
            surface: "outreach",
            preview: "https://preview.example.com/email",
          },
        },
      ],
      at(3),
    );
    await expect(
      actOnLoop(
        db,
        niaKoda,
        project.id,
        asked!.loopId!,
        { action: "close", outcome: "done", evidence: [] },
        at(4),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    await actOnLoop(
      db,
      jo,
      project.id,
      asked!.loopId!,
      { action: "close", outcome: "done", evidence: [] },
      at(5),
    );
    const read = await readBrief(db, jo, project.id, at(6));
    expect(read.recent.map((e) => e.title)).toContain(
      "Approved: Email the pilot family about the new dispenser",
    );
    // The agent read the brief; the person sees which version.
    await readBrief(db, niaKoda, project.id, at(7));
    const again = await readBrief(db, jo, project.id, at(8));
    expect(again.briefReads).toEqual([
      expect.objectContaining({ label: "koda", version: 2 }),
    ]);
  });
});

describe("skill runs", () => {
  it("hands one skill to one runner across a group, leaving a paused one alone", async () => {
    const web = await sharedProject("Web A", ["Web"]);
    const watched = await sharedProject("Web B", ["Web"]);
    await sharedProject("Hardware", ["Hardware"]);
    await updateProject(
      db,
      jo,
      watched.id,
      {
        expectedRevision: watched.revision,
        status: "paused",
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
    // A paused project isn't sent work at all.
    expect(Object.keys(run.items)).toEqual([web.id]);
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
