import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { changeAgentKey, readAgents, splitLabel, weekIndex } from "./agents";
import type { ActorGrant } from "./core";
import { keyLabelFor } from "./oauth";
import {
  changeProjectMembers,
  createProject,
  mintAgentKey,
  personGrant,
  recordEvents,
  revokeAgentKey,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-14T15:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

const ana = personGrant("ana");
const ben = personGrant("ben");

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

async function setup() {
  const { db: firestore } = createFirestoreFixture();
  const made = (name: string) =>
    createProject(
      firestore,
      ana,
      { name, line: "", status: "active" },
      daysAgo(120),
    );
  const alpha = await made("Alpha");
  const beta = await made("Beta");
  await changeProjectMembers(
    firestore,
    ana,
    alpha.id,
    { add: { ben: "owner" } },
    daysAgo(120),
  );
  const key = async (
    holder: string,
    label: string,
    projectIds: string[] | null,
  ): Promise<{ grant: ActorGrant; token: string }> => {
    const { token } = await mintAgentKey(
      firestore,
      holder,
      { label, scopes: ["read", "record"], projectIds },
      daysAgo(100),
    );
    return {
      grant: (await verifyAgentKey(firestore, token, daysAgo(100)))!,
      token,
    };
  };
  return { db: firestore, alpha: alpha.id, beta: beta.id, key };
}

const note = (clientId: string, title: string) => ({
  clientId,
  kind: "note" as const,
  title,
});

describe("weekIndex", () => {
  it("puts now in the last week and twelve weeks ago outside", () => {
    expect(weekIndex(NOW.toISOString(), NOW)).toBe(11);
    expect(weekIndex(daysAgo(8).toISOString(), NOW)).toBe(10);
    expect(weekIndex(daysAgo(83).toISOString(), NOW)).toBe(0);
    expect(weekIndex(daysAgo(84).toISOString(), NOW)).toBe(-1);
    expect(weekIndex(new Date(NOW.getTime() + 1000).toISOString(), NOW)).toBe(
      -1,
    );
  });
});

describe("splitLabel", () => {
  it("reads a signed-in connection apart from a pasted key", () => {
    expect(splitLabel(keyLabelFor("Claude"))).toEqual({
      name: "Claude",
      via: "sign-in",
    });
    expect(splitLabel("Laptop")).toEqual({ name: "Laptop", via: "key" });
  });
});

describe("readAgents", () => {
  it("counts each agent's recorded events by week and lists recent activity", async () => {
    const { db, alpha, beta, key } = await setup();
    const claude = await key("ana", keyLabelFor("Claude"), null);
    const cursor = await key("ana", "Cursor", [beta]);
    const bens = await key("ben", "Ben's agent", null);
    await recordEvents(
      db,
      claude.grant,
      alpha,
      [note("a", "Shipped login")],
      daysAgo(1),
    );
    await recordEvents(
      db,
      claude.grant,
      beta,
      [note("b", "Wrote tests")],
      daysAgo(9),
    );
    await recordEvents(
      db,
      cursor.grant,
      beta,
      [note("c", "Fixed build")],
      daysAgo(2),
    );
    await recordEvents(
      db,
      bens.grant,
      alpha,
      [note("d", "Ben's line")],
      daysAgo(3),
    );
    await recordEvents(
      db,
      claude.grant,
      alpha,
      [note("e", "Too old")],
      daysAgo(90),
    );

    const view = await readAgents(db, ana, NOW);
    const byName = new Map(view.agents.map((agent) => [agent.name, agent]));
    expect([...byName.keys()].sort()).toEqual(["Claude", "Cursor"]);
    expect(byName.get("Claude")).toMatchObject({
      via: "sign-in",
      projects: null,
    });
    expect(byName.get("Claude")!.weeks.slice(-2)).toEqual([1, 1]);
    expect(byName.get("Claude")!.weeks.reduce((a, b) => a + b)).toBe(2);
    // Last recorded reads the same events as the chart: the 90-day line is
    // outside both.
    expect(byName.get("Claude")!.lastRecordedAt).toBe(daysAgo(1).toISOString());
    expect(byName.get("Cursor")!.lastRecordedAt).toBe(daysAgo(2).toISOString());
    expect(byName.get("Cursor")).toMatchObject({
      via: "key",
      projects: [{ id: beta, name: "Beta" }],
    });
    expect(view.recent.map((line) => line.title)).toEqual([
      "Shipped login",
      "Fixed build",
      "Ben's line",
      "Wrote tests",
    ]);
    expect(
      view.recent.find((line) => line.title === "Ben's line"),
    ).toMatchObject({
      yours: false,
      projectName: "Alpha",
    });
  });

  it("shows an agent only what its own reach covers", async () => {
    const { db, alpha, beta, key } = await setup();
    const narrow = await key("ana", "Narrow", [beta]);
    await key("ana", "Wide", null);
    await key("ana", "Alpha only", [alpha]);
    const claude = await key("ana", "Claude", null);
    await recordEvents(
      db,
      claude.grant,
      alpha,
      [note("a", "On alpha")],
      daysAgo(1),
    );

    const view = await readAgents(db, narrow.grant, NOW);
    expect(view.agents.map((agent) => agent.name).sort()).toEqual([
      "Claude",
      "Narrow",
      "Wide",
    ]);
    for (const agent of view.agents) {
      expect(agent.projects).toEqual([{ id: beta, name: "Beta" }]);
    }
    expect(view.agents.find((agent) => agent.you)?.name).toBe("Narrow");
    expect(view.recent).toEqual([]);
  });

  it("refuses a key without read", async () => {
    const { db } = await setup();
    const { token } = await mintAgentKey(
      db,
      "ana",
      { label: "Writer", scopes: ["record"], projectIds: null },
      NOW,
    );
    const grant = (await verifyAgentKey(db, token, NOW))!;
    await expect(readAgents(db, grant, NOW)).rejects.toThrow("cannot read");
  });
});

describe("changeAgentKey", () => {
  it("renames, keeps a sign-in mark, and narrows to the holder's projects", async () => {
    const { db, beta, key } = await setup();
    const claude = await key("ana", keyLabelFor("Claude"), null);
    const id =
      claude.grant.actor.kind === "agent" ? claude.grant.actor.keyId : "";
    await recordEvents(
      db,
      claude.grant,
      beta,
      [note("a", "Before the rename")],
      daysAgo(1),
    );
    await changeAgentKey(db, "ana", id, {
      name: "Claude at work",
      projectIds: [beta],
    });
    const after = (await verifyAgentKey(db, claude.token, NOW))!;
    expect(after.actor).toMatchObject({ label: "Claude at work (signed in)" });
    expect(after.projectIds).toEqual([beta]);
    expect(
      (await readAgents(db, ana, NOW)).agents.find((agent) => agent.id === id),
    ).toMatchObject({ name: "Claude at work", via: "sign-in" });
    // What it wrote before the rename reads under its name now.
    expect((await readAgents(db, ana, NOW)).recent[0]?.agentName).toBe(
      "Claude at work",
    );
    await changeAgentKey(db, "ana", id, { projectIds: null });
    expect(
      (await verifyAgentKey(db, claude.token, NOW))!.projectIds,
    ).toBeNull();
  });

  it("refuses another holder's key, a project the holder is not on, and an empty reach", async () => {
    const { db, alpha, key } = await setup();
    const anaKey = await key("ana", "Mine", null);
    const id =
      anaKey.grant.actor.kind === "agent" ? anaKey.grant.actor.keyId : "";
    await expect(
      changeAgentKey(db, "ben", id, { name: "Stolen" }),
    ).rejects.toThrow("unavailable");
    await expect(
      changeAgentKey(db, "ana", id, { projectIds: ["nope"] }),
    ).rejects.toThrow("unavailable");
    await expect(
      changeAgentKey(db, "ana", id, { projectIds: [] }),
    ).rejects.toThrow("at least one");
    // Ben is on alpha, so his own key may be limited to it.
    const bens = await key("ben", "Ben", null);
    const benId =
      bens.grant.actor.kind === "agent" ? bens.grant.actor.keyId : "";
    await changeAgentKey(db, "ben", benId, { projectIds: [alpha] });
    expect(ben.principalId).toBe("ben");
  });
});

describe("switching an agent off", () => {
  it("stops its key at once and keeps what it recorded", async () => {
    const { db, alpha, key } = await setup();
    const claude = await key("ana", "Claude", null);
    const id =
      claude.grant.actor.kind === "agent" ? claude.grant.actor.keyId : "";
    await recordEvents(
      db,
      claude.grant,
      alpha,
      [note("a", "Before")],
      daysAgo(1),
    );
    await revokeAgentKey(db, "ana", id, NOW);
    expect(await verifyAgentKey(db, claude.token, NOW)).toBeNull();
    await expect(
      changeAgentKey(db, "ana", id, { name: "Back" }),
    ).rejects.toThrow("switched off");
    const view = await readAgents(db, ana, NOW);
    expect(view.agents).toEqual([]);
    expect(view.recent.map((line) => line.title)).toEqual(["Before"]);
  });
});
