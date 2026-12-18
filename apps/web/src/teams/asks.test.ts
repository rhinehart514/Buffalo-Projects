// @vitest-environment node
import { teamAskSchema } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  askTeamChange as askAny,
  carryOutTeamAsk,
  type TeamAskReply,
} from "./asks";
import {
  joinLinkOf,
  joinTeam,
  pendingInvites,
  readTeam,
  setJoinLink,
  teamMembers,
  teamsOf,
} from "./store";
import { readTeamTable } from "./tableStore";

import { RecordRuleBroken } from "@/projectRecord/core";
import { answerHandoff } from "@/projectRecord/handoffStore";
import {
  createProject,
  loadProject,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "@/projectRecord/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-15T17:00:00Z");

type Asked = Extract<TeamAskReply, { asked: unknown }>;
type Joined = Extract<TeamAskReply, { join: unknown }>;
type Invited = Extract<TeamAskReply, { invite: unknown }>;

/** An ask that waits on an approval: its links. */
async function askTeamChange(
  ...args: Parameters<typeof askAny>
): Promise<Asked> {
  const reply = await askAny(...args);
  if (!("asked" in reply)) {
    throw new Error("expected approval links");
  }
  return reply;
}

async function readJoin(...args: Parameters<typeof askAny>): Promise<Joined> {
  const reply = await askAny(...args);
  if (!("join" in reply)) {
    throw new Error("expected a join preview");
  }
  return reply;
}

async function setup() {
  const { db } = createFirestoreFixture();
  const ana = personGrant("ana");
  await db
    .collection("teams")
    .doc("t1")
    .set({ name: "Kiln Works", createdAt: NOW.toISOString() });
  for (const [uid, role] of [
    ["ana", "owner"],
    ["bo", "member"],
  ] as const) {
    await db
      .collection("teamMembers")
      .doc(`t1_${uid}`)
      .set({ teamId: "t1", uid, role, joinedAt: NOW.toISOString() });
  }
  const project = await createProject(
    db,
    ana,
    { name: "Glaze", line: "", status: "active" },
    NOW,
  );
  const { token } = await mintAgentKey(
    db,
    "ana",
    { label: "Claude", scopes: ["read", "record", "team"], projectIds: null },
    NOW,
  );
  const agent = (await verifyAgentKey(db, token, NOW))!;
  return { db, ana, agent, projectId: project.id };
}

describe("an agent asks its person to change a team (12/15)", () => {
  it("puts a project in the team only once the person approves, sharing it with the team", async () => {
    const { db, ana, agent, projectId } = await setup();
    const { asked, team } = await askTeamChange(
      db,
      agent,
      "t1",
      { kind: "put-in", projectIds: [projectId] },
      NOW,
    );
    expect(team).toContain("/projects?team=t1");
    expect(asked).toHaveLength(1);
    expect(asked[0]!.status).toBe("asked");
    expect(asked[0]!.link).toContain("/h/");
    // Nothing changed yet: bo isn't on it.
    expect((await loadProject(db, projectId)).members.bo).toBeUndefined();

    const answered = await answerHandoff(
      db,
      ana,
      asked[0]!.handoffId!,
      { approve: true },
      NOW,
    );
    const done = await carryOutTeamAsk(db, ana, answered, NOW);
    expect(done.state).toBe("completed");
    expect((await loadProject(db, projectId)).members.bo).toBe("contributor");
    const table = await readTeamTable(db, agent, "t1", NOW);
    expect(table.rows.map((row) => row.project.id)).toEqual([projectId]);

    // Asking again: already in.
    const again = await askTeamChange(
      db,
      agent,
      "t1",
      { kind: "put-in", projectIds: [projectId] },
      NOW,
    );
    expect(again.asked[0]!.status).toBe("already");
  });

  it("a declined ask changes nothing", async () => {
    const { db, ana, agent, projectId } = await setup();
    const { asked } = await askTeamChange(
      db,
      agent,
      "t1",
      { kind: "put-in", projectIds: [projectId] },
      NOW,
    );
    const answered = await answerHandoff(
      db,
      ana,
      asked[0]!.handoffId!,
      { approve: false },
      NOW,
    );
    await carryOutTeamAsk(db, ana, answered, NOW);
    expect((await loadProject(db, projectId)).members.bo).toBeUndefined();
  });

  it("an agent can't approve its own ask", async () => {
    const { db, agent, projectId } = await setup();
    const { asked } = await askTeamChange(
      db,
      agent,
      "t1",
      { kind: "put-in", projectIds: [projectId] },
      NOW,
    );
    await expect(
      answerHandoff(db, agent, asked[0]!.handoffId!, { approve: true }, NOW),
    ).rejects.toThrow(RecordRuleBroken);
  });

  it("adds a column once a team owner approves", async () => {
    const { db, ana, agent, projectId } = await setup();
    const put = await askTeamChange(
      db,
      agent,
      "t1",
      { kind: "put-in", projectIds: [projectId] },
      NOW,
    );
    await carryOutTeamAsk(
      db,
      ana,
      await answerHandoff(
        db,
        ana,
        put.asked[0]!.handoffId!,
        { approve: true },
        NOW,
      ),
      NOW,
    );
    const { asked } = await askTeamChange(
      db,
      agent,
      "t1",
      {
        kind: "column",
        column: { name: "Owner", kind: "value", valueType: "text" },
      },
      NOW,
    );
    const done = await carryOutTeamAsk(
      db,
      ana,
      await answerHandoff(
        db,
        ana,
        asked[0]!.handoffId!,
        { approve: true },
        NOW,
      ),
      NOW,
    );
    expect(done.state).toBe("completed");
    const table = await readTeamTable(db, agent, "t1", NOW);
    expect(table.columns.map((c) => c.name)).toEqual(["Owner"]);
  });

  it("starts a team with the person's projects only once they approve, as their own act", async () => {
    const { db, ana, agent, projectId } = await setup();
    const second = await createProject(
      db,
      ana,
      { name: "Kiln", line: "", status: "active" },
      NOW,
    );
    const before = (await teamsOf("ana", db)).length;
    const { asked, team } = await askTeamChange(
      db,
      agent,
      null,
      teamAskSchema.parse({
        kind: "start",
        name: "  Studio  ",
        projectIds: [projectId, second.id],
      }),
      NOW,
    );
    expect(team).toBeNull();
    expect(asked).toHaveLength(1);
    expect(asked[0]!.projectId).toBe(projectId);
    expect(asked[0]!.link).toContain("/h/");
    // Nothing started yet.
    expect((await teamsOf("ana", db)).length).toBe(before);

    const answered = await answerHandoff(
      db,
      ana,
      asked[0]!.handoffId!,
      { approve: true },
      NOW,
    );
    expect(answered.consent?.ask).toContain(
      "Start the team Studio and put Glaze, Kiln in it",
    );
    const done = await carryOutTeamAsk(db, ana, answered, NOW);
    expect(done.state).toBe("completed");
    const mine = await teamsOf("ana", db);
    expect(mine.length).toBe(before + 1);
    const startedId = mine.find((item) => item.teamId !== "t1")!.teamId;
    const started = (await readTeam(startedId, db))!;
    expect(started.name).toBe("Studio");
    const people = await teamMembers(started.id, db);
    expect(people).toEqual([
      expect.objectContaining({ uid: "ana", role: "owner" }),
    ]);
    const table = await readTeamTable(db, ana, started.id, NOW);
    expect(table.rows.map((row) => row.project.id).sort()).toEqual(
      [projectId, second.id].sort(),
    );
    expect(JSON.stringify(done)).toContain(
      "Started Studio with Glaze, Kiln. To bring people in, make a join link on the team page.",
    );
    expect(JSON.stringify(done)).toContain(`/projects?team=${started.id}`);
  });

  it("a start that breaks a rule by the yes fails, starting no team", async () => {
    const { db, ana, agent, projectId } = await setup();
    const before = (await teamsOf("ana", db)).length;
    const { asked } = await askTeamChange(
      db,
      agent,
      null,
      { kind: "start", name: "Studio", projectIds: [projectId] },
      NOW,
    );
    // Meanwhile the project went into another team.
    const put = await askTeamChange(
      db,
      agent,
      "t1",
      { kind: "put-in", projectIds: [projectId] },
      NOW,
    );
    await carryOutTeamAsk(
      db,
      ana,
      await answerHandoff(
        db,
        ana,
        put.asked[0]!.handoffId!,
        { approve: true },
        NOW,
      ),
      NOW,
    );
    const done = await carryOutTeamAsk(
      db,
      ana,
      await answerHandoff(
        db,
        ana,
        asked[0]!.handoffId!,
        { approve: true },
        NOW,
      ),
      NOW,
    );
    expect(done.state).toBe("failed");
    expect(JSON.stringify(done)).toContain("is in another team");
    expect((await teamsOf("ana", db)).length).toBe(before);
  });

  it("a declined start starts nothing", async () => {
    const { db, ana, agent, projectId } = await setup();
    const before = (await teamsOf("ana", db)).length;
    const { asked } = await askTeamChange(
      db,
      agent,
      null,
      { kind: "start", name: "Studio", projectIds: [projectId] },
      NOW,
    );
    const answered = await answerHandoff(
      db,
      ana,
      asked[0]!.handoffId!,
      { approve: false },
      NOW,
    );
    await carryOutTeamAsk(db, ana, answered, NOW);
    expect((await teamsOf("ana", db)).length).toBe(before);
  });

  it("refuses to start a team with a project the person doesn't own", async () => {
    const { db, agent, projectId } = await setup();
    const bo = personGrant("bo");
    const theirs = await createProject(
      db,
      bo,
      { name: "Bo's", line: "", status: "active" },
      NOW,
    );
    await expect(
      askTeamChange(
        db,
        agent,
        null,
        { kind: "start", name: "Studio", projectIds: [projectId, theirs.id] },
        NOW,
      ),
    ).rejects.toThrow("is unavailable");
  });

  it("refuses to start a team with a project already in one", async () => {
    const { db, ana, agent, projectId } = await setup();
    const put = await askTeamChange(
      db,
      agent,
      "t1",
      { kind: "put-in", projectIds: [projectId] },
      NOW,
    );
    await carryOutTeamAsk(
      db,
      ana,
      await answerHandoff(
        db,
        ana,
        put.asked[0]!.handoffId!,
        { approve: true },
        NOW,
      ),
      NOW,
    );
    await expect(
      askTeamChange(
        db,
        agent,
        null,
        { kind: "start", name: "Studio", projectIds: [projectId] },
        NOW,
      ),
    ).rejects.toThrow("is in another team");
  });

  it("reads a join link its person gave it, never joining", async () => {
    const { db, agent } = await setup();
    // carl's team, with its join link on; ana isn't on it.
    await db
      .collection("teams")
      .doc("t2")
      .set({ name: "Foundry", createdAt: NOW.toISOString() });
    await db.collection("teamMembers").doc("t2_carl").set({
      teamId: "t2",
      uid: "carl",
      role: "owner",
      joinedAt: NOW.toISOString(),
    });
    const token = await setJoinLink(db, "carl", "t2", true, NOW);
    expect(token).not.toBeNull();
    for (const link of [
      `https://buffaloprojects.com/projects?join=${token}`,
      `buffaloprojects.com/projects?join=${token}`,
      // What the team page copies: through sign-in.
      `https://buffaloprojects.com/signin?redirect=${encodeURIComponent(`/projects?join=${token}`)}`,
      token!,
    ]) {
      const { join } = await readJoin(
        db,
        agent,
        null,
        { kind: "join", link },
        NOW,
      );
      expect(join).toEqual({
        name: "Foundry",
        on: false,
        link: expect.stringMatching(
          new RegExp(`/projects\\?join=${token}$`, "u"),
        ),
        note: expect.stringContaining(
          "they join Foundry when they say yes there",
        ),
      });
      expect(join).not.toHaveProperty("teamId");
    }
    expect((await teamMembers("t2", db)).map((m) => m.uid)).toEqual(["carl"]);
    expect(await joinLinkOf(db, "carl", "t2")).toBe(token);

    // Already on its own team: says so, with the teamId.
    const own = await setJoinLink(db, "ana", "t1", true, NOW);
    const { join } = await readJoin(
      db,
      agent,
      null,
      { kind: "join", link: own! },
      NOW,
    );
    expect(join).toMatchObject({ name: "Kiln Works", on: true, teamId: "t1" });
  });

  it("a bad or turned-off join link is not found", async () => {
    const { db, agent } = await setup();
    for (const link of ["https://example.com/nope", "z".repeat(32)]) {
      await expect(
        askAny(db, agent, null, { kind: "join", link }, NOW),
      ).rejects.toMatchObject({
        code: "not-found",
        message: "That link was turned off or ran out",
      });
    }
  });

  it("start and join don't name a team; put-in and column do", async () => {
    const { db, agent, projectId } = await setup();
    await expect(
      askAny(db, agent, null, { kind: "put-in", projectIds: [projectId] }, NOW),
    ).rejects.toThrow("pass teamId");
    await expect(
      askAny(
        db,
        agent,
        "t1",
        { kind: "start", name: "Studio", projectIds: [projectId] },
        NOW,
      ),
    ).rejects.toThrow("without teamId");
  });

  it("only an agent with the team scope asks", async () => {
    const { db, ana, projectId } = await setup();
    await expect(
      askAny(
        db,
        ana,
        null,
        { kind: "start", name: "Studio", projectIds: [projectId] },
        NOW,
      ),
    ).rejects.toThrow(RecordRuleBroken);
    const { token } = await mintAgentKey(
      db,
      "ana",
      { label: "Reader", scopes: ["read", "record"], projectIds: null },
      NOW,
    );
    const noTeam = (await verifyAgentKey(db, token, NOW))!;
    await expect(
      askAny(db, noTeam, null, { kind: "join", link: "z".repeat(32) }, NOW),
    ).rejects.toThrow("no team scope");
  });

  it("a team owner's agent makes an invite at once; the invitee joins only by their own yes (12/18)", async () => {
    const { db, agent } = await setup();
    const reply = (await askAny(
      db,
      agent,
      "t1",
      { kind: "invite", label: "Dee" },
      NOW,
    )) as Invited;
    expect(reply.invite).toMatchObject({ team: "Kiln Works", label: "Dee" });
    expect(reply.invite.link).toContain("/signin?redirect=");
    // Nobody new is on the team until Dee says yes.
    expect((await teamMembers("t1", db)).map((m) => m.uid).sort()).toEqual([
      "ana",
      "bo",
    ]);
    const waiting = await pendingInvites(db, "ana", "t1", NOW);
    expect(waiting.map((invite) => invite.label)).toEqual(["Dee"]);

    const token = decodeURIComponent(reply.invite.link).split("join=")[1]!;
    await joinTeam(db, "dee", token, NOW);
    expect((await teamMembers("t1", db)).map((m) => m.uid)).toContain("dee");
    // One use.
    await expect(joinTeam(db, "eve", token, NOW)).rejects.toThrow(
      "turned off or ran out",
    );
  });

  it("only an owner's unlimited key invites", async () => {
    const { db, projectId } = await setup();
    const keyOf = async (uid: string, projectIds: string[] | null) => {
      const { token } = await mintAgentKey(
        db,
        uid,
        { label: "Claude", scopes: ["read", "record", "team"], projectIds },
        NOW,
      );
      return (await verifyAgentKey(db, token, NOW))!;
    };
    const ask = { kind: "invite", label: "Dee" } as const;
    await expect(
      askAny(db, await keyOf("bo", null), "t1", ask, NOW),
    ).rejects.toThrow("Only an owner of Kiln Works invites");
    await expect(
      askAny(db, await keyOf("ana", [projectId]), "t1", ask, NOW),
    ).rejects.toThrow("limited to some projects");
    await expect(
      askAny(db, personGrant("ana"), "t1", ask, NOW),
    ).rejects.toThrow(RecordRuleBroken);
    expect(teamAskSchema.safeParse({ kind: "invite", label: "" }).success).toBe(
      false,
    );
  });
});
