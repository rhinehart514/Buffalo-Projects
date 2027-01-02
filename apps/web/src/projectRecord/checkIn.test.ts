import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import {
  handoffSchema,
  handoffStepsSchema,
  type AgentScope,
  type HandoffSteps,
} from "@buffalo/schema";

import { RecordRuleBroken } from "./core";
import {
  createSteps,
  forgetHandoffsOf,
  listProjectHandoffs,
  moveByLink,
  readHandoff,
  readWaiting,
  updateHandoff,
} from "./handoffStore";
import { waitedMove } from "./handoffs";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  deleteProject,
  leaveProjectRecords,
  mintAgentKey,
  personGrant,
  recordEvents,
  sourceAdapterGrant,
  verifyAgentKey,
} from "./store";
import { linkProjectToTeam } from "./teamLinksStore";

import { readTeamCatchUp } from "@/teams/catchUp";
import { createTeam, syncTeam } from "@/teams/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

// Next steps from a Tuesday check-in: someone's agent sends them, each
// person gets only their own as a suggestion, and what they accept is
// ordinary open work the next check-in starts from.

const TUESDAY = "2026-12-22";
const T0 = new Date("2026-12-23T01:00:00.000Z"); // Tuesday evening in Buffalo.
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const ana = personGrant("ana");
const bo = personGrant("bo");
const cy = personGrant("cy");

async function rejected(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(RecordRuleBroken);
  await expect(work).rejects.toMatchObject({ code });
}

/** Kiln, run by Ana, Bo and Cy. */
async function setup() {
  const { db, values } = createFirestoreFixture();
  const project = await createProject(
    db,
    ana,
    { name: "Kiln", line: "", status: "active" },
    T0,
  );
  await changeProjectMembers(
    db,
    ana,
    project.id,
    { add: { bo: "owner", cy: "owner" } },
    T0,
  );
  return { db, values, projectId: project.id };
}

async function agentOf(
  db: Firestore,
  holder: string,
  scopes: AgentScope[] = ["read", "record"],
  projectIds: string[] | null = null,
) {
  const { token } = await mintAgentKey(
    db,
    holder,
    { label: "koda", scopes, projectIds },
    T0,
  );
  return (await verifyAgentKey(db, token, T0))!;
}

const toBo = { kind: "person", id: "bo" } as const;

function steps(
  list: HandoffSteps["steps"],
  checkIn: string = TUESDAY,
): HandoffSteps {
  return handoffStepsSchema.parse({ checkIn, steps: list });
}

/** Ana's agent suggests one step to Bo. */
async function suggested(
  extra: Partial<HandoffSteps["steps"][number]> = {},
  world?: Awaited<ReturnType<typeof setup>>,
) {
  const made = world ?? (await setup());
  const [sent] = await createSteps(
    made.db,
    await agentOf(made.db, "ana"),
    steps([
      { projectId: made.projectId, ask: "Glaze the mugs", to: toBo, ...extra },
    ]),
    at(1),
  );
  return { ...made, id: sent!.handoff!.id };
}

const idsOf = async (
  db: Firestore,
  grant: Parameters<typeof listProjectHandoffs>[1],
  projectId: string,
) =>
  (
    await listProjectHandoffs(db, grant, projectId, { openOnly: false })
  ).handoffs.map((h) => h.id);

describe("sending next steps from a check-in", () => {
  it("suggests each person only their own, says why one wasn't sent, and never stops the rest", async () => {
    const { db, projectId } = await setup();
    const sent = await createSteps(
      db,
      await agentOf(db, "ana"),
      steps([
        { projectId, ask: "Order clay" },
        { projectId, ask: "Glaze the mugs", to: toBo, by: "2026-12-29" },
        { projectId, ask: "Come by", to: { kind: "person", id: "stranger" } },
        { projectId: "elsewhere", ask: "Fix the site" },
      ]),
      at(1),
    );
    expect(sent.map(({ error }) => error === null)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    // No one named: it is the sender's own person's.
    expect(sent[0]!.handoff).toMatchObject({
      to: { kind: "person", id: "ana" },
      stateWords: "Suggested",
      checkIn: { on: TUESDAY, accepted: false },
    });
    const forBo = (await readWaiting(db, bo, { now: at(2) })).waiting;
    expect(forBo.map((h) => h.ask)).toEqual(["Glaze the mugs"]);
    expect(forBo[0]!.checkIn).toEqual({
      on: TUESDAY,
      by: "2026-12-29",
      accepted: false,
    });
    expect(
      (await readWaiting(db, ana, { now: at(2) })).waiting.map((h) => h.ask),
    ).toEqual(["Order clay"]);
    expect((await readWaiting(db, cy, { now: at(2) })).total).toBe(0);
  });

  it("lands on the first when sent again, and refuses a check-in that hasn't happened or an agent to do it", async () => {
    const { db, projectId, id } = await suggested();
    const agent = await agentOf(db, "ana", ["read", "record"]);
    const again = steps([{ projectId, ask: "Order clay" }]);
    const first = await createSteps(db, agent, again, at(2));
    const second = await createSteps(db, agent, again, at(3));
    expect(second[0]!.handoff!.id).toBe(first[0]!.handoff!.id);
    expect(second[0]!.handoff!.id).not.toBe(id);

    await rejected(
      createSteps(db, agent, { ...again, checkIn: "2026-12-29" }, at(4)),
      "invalid",
    );
    const toAgent = await createSteps(
      db,
      ana,
      steps([
        { projectId, ask: "Draft it", to: { kind: "agent", keyId: "k1" } },
      ]),
      at(4),
    );
    expect(toAgent[0]!.error).toContain("goes to a person");
  });

  it("keeps to what a key may write and reach", async () => {
    const { db, projectId } = await setup();
    const other = await createProject(
      db,
      ana,
      { name: "Loom", line: "", status: "active" },
      T0,
    );
    const reader = await agentOf(db, "ana", ["read"]);
    const loomOnly = await agentOf(db, "ana", ["read", "record"], [other.id]);
    const list = steps([
      { projectId, ask: "Order clay" },
      { projectId: other.id, ask: "Warp the loom" },
    ]);
    const refused = await createSteps(db, reader, list, at(1));
    expect(refused.map(({ handoff }) => handoff)).toEqual([null, null]);
    const limited = await createSteps(db, loomOnly, list, at(1));
    expect(limited.map(({ handoff }) => handoff?.ask ?? null)).toEqual([
      null,
      "Warp the loom",
    ]);
  });

  it("gives someone outside a private link to accept from, and stores nothing about who was there", async () => {
    const { db, values, projectId } = await setup();
    const [sent] = await createSteps(
      db,
      ana,
      steps([
        { projectId, ask: "Send photos", to: { kind: "link", name: "Sam" } },
      ]),
      at(1),
    );
    const token = sent!.handoff!.outsideLink!.split("/o/")[1]!;
    await moveByLink(db, token, { state: "working" }, at(2));
    const stored = handoffSchema.parse(
      values.get(`recordHandoffs/${sent!.handoff!.id}`),
    );
    expect(stored.checkIn).toEqual({ on: TUESDAY, accepted: true });
    expect(stored.state).toBe("working");
  });
});

describe("until it is accepted", () => {
  it("nobody else on the project reads, lists or moves it; accepting makes it open work everyone there sees", async () => {
    const { db, projectId, id } = await suggested();
    expect(await idsOf(db, cy, projectId)).toEqual([]);
    expect(await idsOf(db, bo, projectId)).toEqual([id]);
    expect(await idsOf(db, ana, projectId)).toEqual([id]);
    await rejected(readHandoff(db, cy, id, at(2)), "not-found");
    await rejected(
      updateHandoff(db, cy, projectId, id, { state: "canceled" }, at(2)),
      "not-found",
    );

    await updateHandoff(
      db,
      bo,
      projectId,
      id,
      { state: "working", ask: "Glaze six mugs" },
      at(3),
    );
    expect(await readHandoff(db, cy, id, at(4))).toMatchObject({
      ask: "Glaze six mugs",
      stateWords: "Working",
      checkIn: { on: TUESDAY, accepted: true },
    });
  });

  it("never rides along in the context of another handoff", async () => {
    const { db, projectId, id } = await suggested();
    const [own] = await createSteps(
      db,
      cy,
      steps([{ projectId, ask: "Sweep up" }]),
      at(2),
    );
    const context = JSON.stringify(
      (await readHandoff(db, cy, own!.handoff!.id, at(3))).context,
    );
    expect(context).not.toContain("Glaze the mugs");
    expect(context).not.toContain(id);
  });

  it("stays out of a teammate's team page until accepted", async () => {
    const world = await suggested();
    const { db, projectId, id } = world;
    const team = await createTeam(db, "ana", "Potters", T0);
    for (const uid of ["bo", "cy"]) {
      await db.collection("teamMembers").doc(`${team.id}_${uid}`).set({
        teamId: team.id,
        uid,
        role: "member",
        joinedAt: T0.toISOString(),
      });
    }
    await linkProjectToTeam(db, ana, projectId, team.id, T0);
    await syncTeam(db, team.id, { now: T0 });
    const open = async () =>
      (await readTeamCatchUp(db, cy, team.id, undefined, at(9))).open;
    expect(await open()).toEqual([]);
    await updateHandoff(db, bo, projectId, id, { state: "working" }, at(3));
    expect(await open()).toMatchObject([
      { id, ask: "Glaze the mugs", checkIn: { on: TUESDAY, accepted: true } },
    ]);
  });

  it("dropped or taken back stays between the two of them", async () => {
    const dropped = await suggested();
    await updateHandoff(
      dropped.db,
      bo,
      dropped.projectId,
      dropped.id,
      { state: "failed" },
      at(2),
    );
    expect(await idsOf(dropped.db, cy, dropped.projectId)).toEqual([]);
    expect(await readHandoff(dropped.db, bo, dropped.id, at(3))).toMatchObject({
      stateWords: "Dropped",
    });

    const back = await suggested();
    await updateHandoff(
      back.db,
      ana,
      back.projectId,
      back.id,
      { state: "canceled" },
      at(2),
    );
    expect(await idsOf(back.db, cy, back.projectId)).toEqual([]);
    expect((await readWaiting(back.db, bo, { now: at(3) })).total).toBe(0);
  });

  it("only who it is for accepts, finishes or rewords it", async () => {
    const { db, projectId, id } = await suggested();
    for (const state of ["working", "completed"] as const) {
      await rejected(
        updateHandoff(db, ana, projectId, id, { state, message: "ok" }, at(2)),
        "forbidden",
      );
    }
    await rejected(
      updateHandoff(
        db,
        bo,
        projectId,
        id,
        { state: "failed", ask: "Something else" },
        at(2),
      ),
      "invalid",
    );
    await updateHandoff(db, bo, projectId, id, { state: "working" }, at(3));
    await rejected(
      updateHandoff(
        db,
        bo,
        projectId,
        id,
        { state: "completed", ask: "Something easier" },
        at(4),
      ),
      "invalid",
    );
  });

  it("their agent says what was done when it finishes one for them", async () => {
    const { db, projectId, id } = await suggested();
    const agent = await agentOf(db, "bo");
    await rejected(
      updateHandoff(db, agent, projectId, id, { state: "completed" }, at(2)),
      "invalid",
    );
    const done = await updateHandoff(
      db,
      agent,
      projectId,
      id,
      { state: "completed", message: "Six mugs glazed" },
      at(3),
    );
    expect(done).toMatchObject({
      state: "completed",
      checkIn: { accepted: true },
    });
  });
});

describe("what a source shows", () => {
  async function withCommit(when: "before" | "after") {
    const world = await setup();
    const { db, projectId } = world;
    const repo = await attachSource(
      db,
      ana,
      projectId,
      { kind: "repo", ref: "kiln/app", countsPublicly: false },
      T0,
    );
    const { id } = await suggested(
      {
        doneWhen: { kind: "commit", sourceId: repo.id, match: "login" },
      },
      world,
    );
    const commit = () =>
      recordEvents(
        db,
        sourceAdapterGrant("ana", projectId, repo.id, "github"),
        projectId,
        [
          {
            clientId: "commit:abc",
            kind: "commit",
            title: "Fix login",
            at: at(5).toISOString(),
            sourceId: repo.id,
          },
        ],
        at(6),
      );
    const accept = (minutes: number) =>
      updateHandoff(db, bo, projectId, id, { state: "working" }, at(minutes));
    if (when === "before") {
      await commit();
      // It isn't their work yet, so nothing closes it.
      expect((await readHandoff(db, bo, id, at(7))).stateWords).toBe(
        "Suggested",
      );
      await accept(8);
    } else {
      await accept(2);
      await commit();
    }
    return readHandoff(db, bo, id, at(9));
  }

  it.each(["before", "after"] as const)(
    "closes an accepted step when the evidence came %s it was accepted",
    async (when) => {
      expect(await withCommit(when)).toMatchObject({
        state: "completed",
        closedBy: "evidence",
        evidence: { title: "Fix login" },
      });
    },
  );
});

describe("the next check-in", () => {
  it("starts from what you accepted last time, done or not, and older steps still open, oldest first", async () => {
    const { db, projectId } = await setup();
    const send = async (ask: string, on: string, accept: boolean) => {
      const [sent] = await createSteps(
        db,
        ana,
        steps([{ projectId, ask, to: toBo }], on),
        at(1),
      );
      const { id } = sent!.handoff!;
      if (accept) {
        await updateHandoff(db, bo, projectId, id, { state: "working" }, at(2));
      }
      return id;
    };
    const finish = (id: string) =>
      updateHandoff(db, bo, projectId, id, { state: "completed" }, at(3));
    await send("Old, still open", "2026-12-15", true);
    await finish(await send("Old, finished", "2026-12-15", true));
    await finish(await send("Glaze the mugs", TUESDAY, true));
    await send("Fire the kiln", TUESDAY, true);
    await send("Never accepted", TUESDAY, false);

    const { lastCheckIn } = await readWaiting(db, bo, { now: at(9) });
    expect(lastCheckIn.map((h) => h.ask).slice(0, 1)).toEqual([
      "Old, still open",
    ]);
    expect(new Set(lastCheckIn.map((h) => h.ask))).toEqual(
      new Set(["Old, still open", "Glaze the mugs", "Fire the kiln"]),
    );
    const agent = await agentOf(db, "bo");
    expect(
      (await readWaiting(db, agent, { now: at(9) })).lastCheckIn,
    ).toHaveLength(3);
    // Only yours: never what someone else said they'd do.
    expect((await readWaiting(db, ana, { now: at(9) })).lastCheckIn).toEqual(
      [],
    );
  });
});

describe("while it is open", () => {
  it("never goes back to who took the notes, however long it waits", async () => {
    const { db, values, projectId, id } = await suggested();
    await updateHandoff(db, bo, projectId, id, { state: "working" }, at(2));
    const step = handoffSchema.parse(values.get(`recordHandoffs/${id}`));
    expect(waitedMove(step, "bo", 3, at(60 * 24 * 30))).toBeNull();
  });

  it("lets who sent it answer someone outside without accepting it for them", async () => {
    const { db, projectId } = await setup();
    const [sent] = await createSteps(
      db,
      ana,
      steps([
        { projectId, ask: "Send photos", to: { kind: "link", name: "Sam" } },
      ]),
      at(1),
    );
    const { id, outsideLink } = sent!.handoff!;
    await moveByLink(
      db,
      outsideLink!.split("/o/")[1]!,
      { state: "input-required", message: "Which ones?" },
      at(2),
    );
    expect(
      await updateHandoff(
        db,
        ana,
        projectId,
        id,
        { state: "working", message: "The mugs" },
        at(3),
      ),
    ).toMatchObject({ state: "submitted", checkIn: { accepted: false } });
  });
});

describe("leaving and deleting", () => {
  it("passes an accepted step to an owner when who took it leaves, no longer as something they said", async () => {
    const { db, values, projectId, id } = await suggested();
    await updateHandoff(db, bo, projectId, id, { state: "working" }, at(2));
    await changeProjectMembers(db, ana, projectId, { remove: ["bo"] }, at(3));
    const passed = handoffSchema.parse(values.get(`recordHandoffs/${id}`));
    expect(passed.open).toBe(true);
    expect(passed.to).not.toEqual(toBo);
    expect(passed).not.toHaveProperty("checkIn");
  });

  it("cancels a suggestion when either side leaves the project", async () => {
    for (const gone of ["ana", "bo"]) {
      const { db, values, projectId, id } = await suggested();
      await changeProjectMembers(
        db,
        // The one who started it leaves; anyone else, they take off.
        ana,
        projectId,
        { remove: [gone] },
        at(2),
      );
      expect(handoffSchema.parse(values.get(`recordHandoffs/${id}`))).toEqual(
        expect.objectContaining({ open: false, state: "canceled" }),
      );
    }
  });

  it("leaves an accepted step with who took it when the sender goes, and forgets the sender", async () => {
    const { db, values, projectId, id } = await suggested();
    await updateHandoff(db, bo, projectId, id, { state: "working" }, at(2));
    await leaveProjectRecords(db, "ana", at(3));
    await forgetHandoffsOf(db, "ana", at(3));
    const kept = handoffSchema.parse(values.get(`recordHandoffs/${id}`));
    expect(kept).toMatchObject({ open: true, to: toBo, from: toBo });
    expect(JSON.stringify(kept)).not.toContain('"ana"');
  });

  it("deletes a person's steps with their account, and a project's with the project", async () => {
    const mine = await suggested();
    await updateHandoff(
      mine.db,
      bo,
      mine.projectId,
      mine.id,
      { state: "failed" },
      at(2),
    );
    await leaveProjectRecords(mine.db, "bo", at(3));
    await forgetHandoffsOf(mine.db, "bo", at(3));
    expect(JSON.stringify([...mine.values])).not.toContain("Glaze the mugs");

    const whole = await suggested();
    await deleteProject(whole.db, ana, whole.projectId);
    expect(whole.values.has(`recordHandoffs/${whole.id}`)).toBe(false);
  });
});
