import { describe, expect, it } from "vitest";

import {
  callArgsSchema,
  callTarget,
  deleteAgentCalls,
  type CallArgs,
  readAgentCalls,
  recordAgentCalls,
} from "./agentCallStore";
import { callWords } from "./agentsContract";
import type { ActorGrant } from "./core";
import {
  createProject,
  leaveProjectRecords,
  mintAgentKey,
  personGrant,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-12-14T15:20:00.000Z");
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

const ana = personGrant("ana");

async function setup() {
  const { db } = createFirestoreFixture();
  const zod = await createProject(
    db,
    ana,
    { name: "zod", line: "", status: "active" },
    hoursAgo(500),
  );
  const ky = await createProject(
    db,
    ana,
    { name: "ky", line: "", status: "active" },
    hoursAgo(500),
  );
  const key = async (label: string, projectIds: string[] | null) => {
    const { token } = await mintAgentKey(
      db,
      "ana",
      { label, scopes: ["read", "record", "sources"], projectIds },
      hoursAgo(400),
    );
    return (await verifyAgentKey(db, token, hoursAgo(400)))!;
  };
  return { db, zod: zod.id, ky: ky.id, key };
}

const target = (tool: string, args: CallArgs | string) =>
  callTarget(tool, callArgsSchema.parse(args));

describe("callTarget", () => {
  it("keeps ids, counts and kinds, never a key or a line's text", () => {
    expect(
      target("buffalo.connect", {
        projectId: "p1",
        connector: "stripe",
        key: "rk_live_secret",
      }),
    ).toEqual({
      projectId: "p1",
      teamId: null,
      detail: { connector: "stripe", withKey: true },
    });
    expect(
      target("buffalo.update", { projectId: "p1", line: "a secret plan" }),
    ).toEqual({ projectId: "p1", teamId: null, detail: { fields: ["line"] } });
    expect(
      target("buffalo.record", { projectId: "bad id!", events: [1, 2] }),
    ).toEqual({ projectId: null, teamId: null, detail: { count: 2 } });
    expect(
      target("buffalo.onboard", {
        candidates: [{ repo: "ana/live" }, { repo: "ana/tool" }],
      }),
    ).toEqual({ projectId: null, teamId: null, detail: { count: 2 } });
    expect(target("buffalo.project", "nonsense")).toEqual({
      projectId: null,
      teamId: null,
      detail: {},
    });
  });
});

describe("callWords", () => {
  it("says what each call did in one plain line", () => {
    expect(callWords("buffalo.project", "zod", true, {})).toBe(
      "Read zod’s page",
    );
    expect(callWords("buffalo.project", null, false, {})).toBe(
      "Read your projects",
    );
    expect(callWords("buffalo.attach", "ky", true, { kind: "site" })).toBe(
      "Attached a site to ky",
    );
    expect(callWords("buffalo.team_ask", null, false, { kind: "start" })).toBe(
      "Asked you to start a team",
    );
    expect(callWords("buffalo.team_ask", null, false, { kind: "join" })).toBe(
      "Read a team’s join link",
    );
    expect(callWords("buffalo.team_ask", null, false, { kind: "put-in" })).toBe(
      "Asked you to change a team",
    );
    expect(callWords("buffalo.record", "zod", true, { count: 1 })).toBe(
      "Added 1 update to zod",
    );
    expect(
      callWords("buffalo.connect", "ky", true, {
        connector: "stripe",
        withKey: false,
      }),
    ).toBe("Asked for a link to connect Stripe to ky");
    expect(callWords("buffalo.onboard", null, false, { count: 3 })).toBe(
      "Checked 3 repos and sites to bring in",
    );
    expect(callWords("buffalo.onboard", null, false, { count: 0 })).toBe(
      "Read what to bring in",
    );
    expect(callWords("buffalo.project", null, true, {})).toBe(
      "Read a project’s page",
    );
  });
});

describe("readAgentCalls", () => {
  it("shows a person every call, newest first, with the 24-hour strip", async () => {
    const { db, zod, ky, key } = await setup();
    const claude = await key("Claude (signed in)", null);
    await recordAgentCalls(
      db,
      claude,
      [{ tool: "buffalo.project", args: { projectId: zod }, ok: true }],
      hoursAgo(3),
    );
    await recordAgentCalls(
      db,
      claude,
      [
        {
          tool: "buffalo.attach",
          args: { projectId: ky, kind: "site" },
          ok: true,
        },
      ],
      hoursAgo(0.1),
    );
    await recordAgentCalls(
      db,
      claude,
      [{ tool: "buffalo.project", args: {}, ok: true }],
      hoursAgo(30),
    );

    const view = await readAgentCalls(db, ana, NOW);
    expect(view.calls.map((call) => [call.agentName, call.words])).toEqual([
      ["Claude", "Attached a site to ky"],
      ["Claude", "Read zod’s page"],
      ["Claude", "Read your projects"],
    ]);
    expect(view.calls[0]).toMatchObject({ did: "changed", projectName: "ky" });
    expect(view.hours).toHaveLength(24);
    // The call 30 hours ago is listed but outside the strip.
    expect(view.hours?.reduce((a, b) => a + b, 0)).toBe(2);
    expect(view.hours?.at(-1)).toBe(1);
    expect(view.hours?.at(-4)).toBe(1);
    expect(view.hourAt).toBe("2026-12-14T15:00:00.000Z");

    const since = await readAgentCalls(db, ana, NOW, hoursAgo(1).toISOString());
    expect(since.calls.map((call) => call.words)).toEqual([
      "Attached a site to ky",
    ]);
    expect(since.hours).toBeNull();
  });

  it("shows a key limited to one project only its own calls and that project's", async () => {
    const { db, zod, ky, key } = await setup();
    const wide = await key("Claude", null);
    const narrow: ActorGrant = await key("Cursor", [zod]);
    await recordAgentCalls(
      db,
      wide,
      [
        { tool: "buffalo.project", args: { projectId: ky }, ok: true },
        { tool: "buffalo.project", args: { projectId: zod }, ok: true },
        { tool: "buffalo.project", args: {}, ok: true },
      ],
      hoursAgo(1),
    );
    await recordAgentCalls(
      db,
      narrow,
      [{ tool: "buffalo.project", args: {}, ok: false }],
      hoursAgo(0.5),
    );

    const seen = await readAgentCalls(db, narrow, NOW);
    expect(
      seen.calls.map((call) => `${call.agentName}: ${call.words}`),
    ).toEqual([
      "Cursor: Tried to read your projects",
      "Claude: Read zod’s page",
    ]);
    expect(JSON.stringify(seen)).not.toContain("ky");
    expect(seen.calls[0]?.ok).toBe(false);
    expect(seen.calls[0]?.words).toBe("Tried to read your projects");
  });

  it("refuses a key that cannot read, and goes with the account", async () => {
    const { db, zod } = await setup();
    const { token } = await mintAgentKey(
      db,
      "ana",
      { label: "Writer", scopes: ["record"], projectIds: null },
      hoursAgo(10),
    );
    const writer = (await verifyAgentKey(db, token, hoursAgo(10)))!;
    await expect(readAgentCalls(db, writer, NOW)).rejects.toThrow(
      "This key cannot read",
    );
    await recordAgentCalls(
      db,
      writer,
      [
        {
          tool: "buffalo.record",
          args: { projectId: zod, events: [{}] },
          ok: true,
        },
      ],
      hoursAgo(1),
    );
    expect((await readAgentCalls(db, ana, NOW)).calls).toHaveLength(1);
    await deleteAgentCalls(db, "ana");
    expect((await readAgentCalls(db, ana, NOW)).calls).toHaveLength(0);

    await recordAgentCalls(
      db,
      writer,
      [
        {
          tool: "buffalo.record",
          args: { projectId: zod, events: [{}] },
          ok: true,
        },
      ],
      hoursAgo(1),
    );
    await leaveProjectRecords(db, "ana", NOW);
    expect((await readAgentCalls(db, ana, NOW)).calls).toHaveLength(0);
  });

  it("writes nothing for a person, who calls no tools", async () => {
    const { db } = await setup();
    await recordAgentCalls(
      db,
      ana,
      [{ tool: "buffalo.project", args: {}, ok: true }],
      NOW,
    );
    expect((await readAgentCalls(db, ana, NOW)).calls).toHaveLength(0);
  });
});
