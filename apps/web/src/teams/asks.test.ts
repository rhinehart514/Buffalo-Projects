// @vitest-environment node
import { describe, expect, it } from "vitest";

import { askTeamChange, carryOutTeamAsk } from "./asks";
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
});
