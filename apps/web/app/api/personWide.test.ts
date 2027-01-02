// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentScope } from "@buffalo/schema";

import {
  attachSource,
  createProject,
  mintAgentKey,
  personGrant,
} from "@/projectRecord/store";
import * as firebase from "@/services/firebaseAdmin";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";
import { createFirestoreFixture } from "@/test/firestoreFixture";

// Ana has two projects. Her agent's key reaches only Kiln; the other, a
// secret, is in a team of its own, with work finished, handed over and wanted
// around it. Every address that answers across a person's things is asked
// with that key, and with one that may only record.

const NOW = new Date("2027-01-01T12:00:00.000Z");
const SECRET = "Mustard secret";
const ana = personGrant("ana");

let world: ReturnType<typeof createFirestoreFixture>;
let ids: Record<"kiln" | "secret", string>;

beforeEach(async () => {
  stubBuildRouteAccess();
  world = createFirestoreFixture();
  const { db, seed } = world;
  vi.spyOn(firebase, "adminDb", "get").mockReturnValue(db);
  const start = async (name: string) =>
    (await createProject(db, ana, { name, line: "", status: "active" }, NOW))
      .id;
  ids = { kiln: await start("Kiln"), secret: await start(SECRET) };
  await attachSource(
    db,
    ana,
    ids.secret,
    { kind: "site", ref: "https://secret.example", countsPublicly: true },
    NOW,
  );
  for (const [team, projectId, name] of [
    ["t1", ids.kiln, "Potters"],
    ["t2", ids.secret, `${SECRET} team`],
  ] as const) {
    seed(`teams/${team}`, {
      name,
      createdAt: NOW.toISOString(),
      createdBy: "ana",
    });
    seed(`teamMembers/${team}_ana`, {
      teamId: team,
      uid: "ana",
      role: "owner",
      joinedAt: NOW.toISOString(),
    });
    seed(`recordTeamLinks/${projectId}`, {
      projectId,
      teamId: team,
      linkedAt: NOW.toISOString(),
      granted: [],
    });
  }
  const line = (id: string, projectId: string | null, project: string) =>
    seed(`recordDelivered/${id}`, {
      id,
      holderId: "ana",
      agent: null,
      handoffId: id,
      projectId,
      projectName: projectId && project,
      ask: `Finish ${project}`,
      askedBy: "Ana",
      askedAt: NOW.toISOString(),
      closedAt: NOW.toISOString(),
      closedBy: "person",
      evidence: null,
      outside: projectId === null,
    });
  line("d1", ids.kiln, "Kiln");
  line("d2", ids.secret, SECRET);
  line("d3", null, `${SECRET} outside`);
  line("d4", "deleted-project", `${SECRET} deleted`);
});
afterEach(() => vi.restoreAllMocks());

async function keyOf(scopes: AgentScope[], limited: boolean) {
  const { token } = await mintAgentKey(
    world.db,
    "ana",
    { label: "Claude", scopes, projectIds: limited ? [ids.kiln] : null },
    NOW,
  );
  return token;
}

const handlers = {
  handoffs: () => import("./handoffs/route").then((route) => route.GET),
  teams: () => import("./teams/route").then((route) => route.GET),
  projects: () => import("./projects/route").then((route) => route.GET),
  plan: () => import("./projects/plan/route").then((route) => route.POST),
  lookup: () => import("./projects/lookup/route").then((route) => route.GET),
  kept: () => import("./projects/kept/route").then((route) => route.GET),
  week: () => import("./week/route").then((route) => route.GET),
  wants: () => import("./week/wants/route").then((route) => route.GET),
  person: () => import("./agents/person/route").then((route) => route.GET),
};

async function ask(
  where: keyof typeof handlers,
  token: string,
  { query = "", body }: { query?: string; body?: object } = {},
) {
  const handler = await handlers[where]();
  const response = await handler(
    new Request(`https://buffaloprojects.com/api/${where}${query}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      ...(body && { body: JSON.stringify(body) }),
    }),
  );
  return { status: response.status, text: await response.text() };
}

describe("a key limited to some projects", () => {
  it("is refused what is its person's own", async () => {
    const token = await keyOf(["read", "record", "team"], true);
    for (const where of ["week", "wants", "person", "kept"] as const) {
      expect([where, (await ask(where, token)).status]).toEqual([where, 403]);
    }
  });

  it("gets its own projects from the rest, and no word of any other", async () => {
    const token = await keyOf(["read", "record", "team"], true);
    world.seed("builders/ana/privateContext/wants", { wants: ["funding"] });
    const answers = {
      handoffs: await ask("handoffs", token),
      teams: await ask("teams", token),
      projects: await ask("projects", token),
      plan: await ask("plan", token, {
        body: {
          candidates: [
            { clientId: "c1", name: "Mine", site: "https://secret.example" },
          ],
        },
      }),
    };
    for (const [where, { status, text }] of Object.entries(answers)) {
      expect([where, status]).toEqual([where, 200]);
      expect([where, text.includes(SECRET)]).toEqual([where, false]);
      expect([where, text.includes(ids.secret)]).toEqual([where, false]);
    }
    expect(answers.handoffs.text).toContain("Finish Kiln");
    expect(answers.teams.text).toContain("Potters");
    const plan = JSON.parse(answers.plan.text);
    expect(plan.candidates[0]).toMatchObject({
      status: "taken",
      projectId: null,
    });
    expect(plan.wants).toEqual([]);
  });
});

describe("looking up who an address belongs to", () => {
  it("tells a limited key the same about its person's other project as about anyone's", async () => {
    const token = await keyOf(["read"], true);
    const ben = personGrant("ben");
    const theirs = await createProject(
      world.db,
      ben,
      { name: "Barber", line: "", status: "active" },
      NOW,
    );
    for (const [who, id, ref] of [
      [ben, theirs.id, "https://barber.example"],
      [ana, ids.kiln, "https://kiln.example"],
    ] as const) {
      await attachSource(
        world.db,
        who,
        id,
        { kind: "site", ref, countsPublicly: true },
        NOW,
      );
    }
    const look = (ref: string) =>
      ask("lookup", token, { query: `?kind=site&ref=${ref}` });
    const nobody = await look("nobody.example");
    expect(nobody.status).toBe(200);
    expect(JSON.parse(nobody.text).match).toBeNull();
    expect(await look("secret.example")).toEqual(nobody);
    expect(await look("barber.example")).toEqual(nobody);
    expect((await look("kiln.example")).text).toContain(ids.kiln);
  });
});

describe("a key without the read scope", () => {
  it("reads none of it", async () => {
    const token = await keyOf(["record"], false);
    for (const where of [
      "handoffs",
      "projects",
      "week",
      "wants",
      "person",
      "kept",
    ] as const) {
      expect([where, (await ask(where, token)).status]).toEqual([where, 403]);
    }
    expect(
      (await ask("plan", token, { body: { candidates: [] } })).status,
    ).toBe(403);
    expect(JSON.parse((await ask("teams", token)).text).teams).toEqual([]);
    expect(
      (await ask("lookup", token, { query: "?kind=site&ref=secret.example" }))
        .status,
    ).toBe(403);
    expect(
      (await ask("lookup", token, { query: "?kind=site&ref=nobody.example" }))
        .status,
    ).toBe(403);
  });
});

describe("a key that reads everything of its person's", () => {
  it("still does, except what a deleted project left", async () => {
    const token = await keyOf(["read", "team"], false);
    const { text } = await ask("handoffs", token);
    expect(text).toContain(`Finish ${SECRET}`);
    expect(text).toContain(`Finish ${SECRET} outside`);
    expect(text).not.toContain(`${SECRET} deleted`);
    expect((await ask("teams", token)).text).toContain(`${SECRET} team`);
    expect((await ask("wants", token)).status).toBe(200);
  });
});
