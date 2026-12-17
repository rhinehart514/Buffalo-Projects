import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import {
  handoffCreateSchema,
  handoffRouteSchema,
  type EventInput,
  type Handoff,
  type HandoffRoute,
  type RecordSource,
} from "@buffalo/schema";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken } from "./core";
import {
  WAITED_DAYS,
  routeKindOf,
  routesFor,
  scopeKey,
  suggestedRoutes,
} from "./handoffRules";
import { carryOutRuleAsk, changeRules } from "./handoffRulesAsks";
import {
  askIfQuiet,
  handBackWaited,
  runHandoffRules,
} from "./handoffRulesNightly";
import {
  answerHandoff,
  createHandoff,
  listProjectHandoffs,
  readHandoff,
  readWaiting,
  updateHandoff,
  type HandoffRead,
} from "./handoffStore";
import { nextFor, planRuleHandoff, waitedMove } from "./handoffs";
import { ESCALATE_DAYS } from "./queue";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  loadProject,
  mintAgentKey,
  personGrant,
  recordEvents,
  sourceAdapterGrant,
  updateProject,
  verifyAgentKey,
} from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// Rules and standing routes (12/17): a rule opens or hands back work from
// evidence only, once an owner turned it on; a route hands asks of a kind to
// one person or agent, once a person confirmed it. Neither sends anything,
// and a route never changes what needs a person.

const T0 = new Date("2026-12-17T15:00:00.000Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const days = (n: number) => new Date(T0.getTime() + n * 86_400_000);
const ana = personGrant("ana");
const bo = personGrant("bo");

async function rejected(work: Promise<unknown>, code: string) {
  await expect(work).rejects.toBeInstanceOf(RecordRuleBroken);
  await expect(work).rejects.toMatchObject({ code });
}

async function setup() {
  const { db } = createFirestoreFixture();
  const project = await createProject(
    db,
    ana,
    { name: "Kiln", line: "", status: "active" },
    T0,
  );
  await changeProjectMembers(db, ana, project.id, { add: { bo: "owner" } }, T0);
  const site = await attachSource(
    db,
    ana,
    project.id,
    { kind: "site", ref: "https://kiln.example", countsPublicly: false },
    T0,
  );
  const repo = await attachSource(
    db,
    ana,
    project.id,
    { kind: "repo", ref: "kiln/app", countsPublicly: false },
    T0,
  );
  return { db, projectId: project.id, site, repo };
}

async function agentOf(db: Firestore, holder: string, label = "koda") {
  const { key, token } = await mintAgentKey(
    db,
    holder,
    { label, scopes: ["read", "record"], projectIds: null },
    T0,
  );
  return { grant: (await verifyAgentKey(db, token, T0))!, keyId: key.id };
}

function siteCheck(pass: boolean, day: string): EventInput {
  return {
    clientId: `site:${pass ? "pass" : "fail"}:${day}`,
    kind: "check",
    title: pass ? "Site answers: 200" : "Site answers: no answer",
    data: { name: "Site answers", result: pass ? "pass" : "fail" },
  } as EventInput;
}

async function siteReads(
  db: Firestore,
  projectId: string,
  site: RecordSource,
  input: EventInput,
  now: Date,
) {
  return recordEvents(
    db,
    sourceAdapterGrant("ana", projectId, site.id, "site"),
    projectId,
    [{ ...input, sourceId: site.id, at: now.toISOString() }],
    now,
  );
}

async function ruleAsks(
  db: Firestore,
  projectId: string,
): Promise<HandoffRead[]> {
  const read = await listProjectHandoffs(db, ana, projectId, {
    openOnly: false,
  });
  return read.handoffs.filter((h) => h.rule !== null);
}

function route(
  partial: Partial<HandoffRoute> & Pick<HandoffRoute, "kind" | "to">,
): HandoffRoute {
  const scope = partial.scope ?? { kind: "project" as const, id: "p1" };
  return handoffRouteSchema.parse({
    id: "r1",
    scope,
    scopeKey: scopeKey(scope),
    confirmedBy: "ana",
    confirmedAt: T0.toISOString(),
    proposedBy: { kind: "person", id: "ana" },
    createdAt: T0.toISOString(),
    involved: ["ana"],
    ...partial,
  });
}

describe("routes, pure", () => {
  it("never count a route no person confirmed, and prefer the project's exact kind", () => {
    const unconfirmed = route({
      id: "r0",
      kind: "check",
      to: { kind: "person", id: "cy" },
      confirmedBy: null,
      confirmedAt: null,
    });
    const team = route({
      id: "r2",
      kind: "check",
      to: { kind: "person", id: "dee" },
      scope: { kind: "team", id: "t1" },
    });
    const anyCommit = route({
      id: "r3",
      kind: "commit",
      to: { kind: "person", id: "bo" },
    });
    const oneRepo = route({
      id: "r4",
      kind: "commit:repo1",
      to: { kind: "person", id: "ana" },
    });
    const routes = [unconfirmed, team, anyCommit, oneRepo];
    expect(
      routesFor(routes, { kind: "check", sourceId: "s" }, "p1", "t1").map(
        (r) => r.id,
      ),
    ).toEqual(["r2"]);
    expect(
      routesFor(routes, { kind: "commit", sourceId: "repo1" }, "p1", null).map(
        (r) => r.id,
      ),
    ).toEqual(["r4", "r3"]);
    // No done-when, no kind: no route.
    expect(routesFor(routes, null, "p1", "t1")).toEqual([]);
    expect(routeKindOf({ kind: "ship", sourceId: "s" })).toBe("ship");
  });

  it("suggest a route only after one party closed three asks of a kind", () => {
    const closed = (n: number, to: Handoff["to"]) =>
      ({
        projectId: "p1",
        state: "completed",
        doneWhen: { kind: "check", sourceId: "s" },
        to,
      }) as Handoff;
    const koda = {
      kind: "agent",
      keyId: "k1",
      holderId: "bo",
      label: "koda",
    } as const;
    const two = [closed(1, koda), closed(2, koda)];
    expect(suggestedRoutes(two, [], "p1", new Map())).toEqual([]);
    const three = [...two, closed(3, koda)];
    expect(suggestedRoutes(three, [], "p1", new Map())).toMatchObject([
      {
        kind: "check",
        closed: 3,
        to: { kind: "agent", keyId: "k1" },
        confirm: {
          route: {
            kind: "check",
            to: { kind: "agent", keyId: "k1" },
            scope: "project",
          },
        },
      },
    ]);
    // Already routed: nothing to suggest.
    expect(
      suggestedRoutes(
        three,
        [route({ kind: "check", to: { kind: "person", id: "ana" } })],
        "p1",
        new Map(),
      ),
    ).toEqual([]);
  });
});

describe("the site-down rule", () => {
  it("never fires while it is off", async () => {
    const { db, projectId, site } = await setup();
    await siteReads(db, projectId, site, siteCheck(false, "d1"), at(10));
    expect(await ruleAsks(db, projectId)).toEqual([]);
  });

  it("opens one ask for the owner, never twice, and closes itself when the site answers", async () => {
    const { db, projectId, site } = await setup();
    // A team of one: ana turns it on and it comes to ana.
    await changeRules(db, ana, projectId, { rule: "site-down", on: true }, T0);
    await siteReads(db, projectId, site, siteCheck(false, "d1"), at(10));
    await siteReads(db, projectId, site, siteCheck(false, "d2"), at(20));
    const asks = await ruleAsks(db, projectId);
    expect(asks).toHaveLength(1);
    const opened = asks[0]!;
    expect(opened).toMatchObject({
      ask: "Get https://kiln.example answering again",
      state: "submitted",
      from: { kind: "person", id: "ana" },
      to: { kind: "person", id: "ana" },
      doneWhen: { kind: "check", sourceId: site.id },
      rule: { id: "site-down", key: `site-down:${site.id}` },
    });
    expect(opened.detail).toContain(
      'Opened by a rule, not a person: "When a site check fails"',
    );
    expect(opened.detail).toContain("/app/settings#handoff-rules");
    expect(opened.history[0]?.by).toEqual({
      kind: "system",
      job: "rule:site-down",
    });
    // It lands in ana's Needs you: nothing is sent.
    expect(
      (await readWaiting(db, ana, { now: at(21) })).waiting.map((h) => h.id),
    ).toContain(opened.id);
    await siteReads(db, projectId, site, siteCheck(true, "d3"), at(30));
    const closed = await readHandoff(db, ana, opened.id, at(31));
    expect(closed).toMatchObject({ state: "completed", closedBy: "evidence" });
    // The next failure, with none open, opens a new one.
    await siteReads(db, projectId, site, siteCheck(false, "d4"), at(40));
    expect(
      (await ruleAsks(db, projectId)).filter((h) => h.state === "submitted"),
    ).toHaveLength(1);
  });

  it("goes to the route a person confirmed for site checks", async () => {
    const { db, projectId, site } = await setup();
    const koda = await agentOf(db, "bo");
    await changeRules(db, ana, projectId, { rule: "site-down", on: true }, T0);
    await changeRules(
      db,
      ana,
      projectId,
      {
        route: {
          kind: "check",
          to: { kind: "agent", keyId: koda.keyId },
          scope: "project",
        },
      },
      T0,
    );
    await siteReads(db, projectId, site, siteCheck(false, "d1"), at(10));
    const [opened] = await ruleAsks(db, projectId);
    expect(opened?.to).toMatchObject({ kind: "agent", keyId: koda.keyId });
    expect(opened?.detail).toContain("standing route for site checks");
  });

  it("stops at the project's daily cap", async () => {
    const { db, projectId } = await setup();
    await changeRules(db, ana, projectId, { rule: "site-down", on: true }, T0);
    const sites: RecordSource[] = [];
    for (let i = 0; i < 7; i += 1) {
      sites.push(
        await attachSource(
          db,
          ana,
          projectId,
          {
            kind: "site",
            ref: `https://s${i}.kiln.example`,
            countsPublicly: false,
          },
          T0,
        ),
      );
    }
    for (const [i, s] of sites.entries()) {
      await siteReads(db, projectId, s, siteCheck(false, "d1"), at(10 + i));
    }
    expect(await ruleAsks(db, projectId)).toHaveLength(5);
  });
});

describe("standing routes", () => {
  it("hand an ask with no to to the confirmed route, else an agent's own person", async () => {
    const { db, projectId, site, repo } = await setup();
    const koda = await agentOf(db, "bo");
    const ari = await agentOf(db, "ana", "ari");
    // No route: ari's ask goes to its person.
    const unrouted = await createHandoff(
      db,
      ari.grant,
      projectId,
      handoffCreateSchema.parse({
        clientId: "c1",
        ask: "Ship the fix",
        doneWhen: { kind: "commit", sourceId: repo.id },
      }),
      at(1),
    );
    expect(unrouted.to).toEqual({ kind: "person", id: "ana" });
    // A person with no route and no to is told to say who.
    await rejected(
      createHandoff(
        db,
        ana,
        projectId,
        handoffCreateSchema.parse({ clientId: "c2", ask: "Something" }),
        at(1),
      ),
      "invalid",
    );
    await changeRules(
      db,
      bo,
      projectId,
      {
        route: {
          kind: "check",
          to: { kind: "agent", keyId: koda.keyId },
          scope: "project",
        },
      },
      at(2),
    );
    const routed = await createHandoff(
      db,
      ari.grant,
      projectId,
      handoffCreateSchema.parse({
        clientId: "c3",
        ask: "Get the site up",
        doneWhen: { kind: "check", sourceId: site.id },
      }),
      at(3),
    );
    expect(routed.to).toMatchObject({ kind: "agent", keyId: koda.keyId });
    expect(routed.next).toMatch(
      /^Handed by the standing route for site checks/u,
    );
    // Naming who still wins over a route.
    const named = await createHandoff(
      db,
      ari.grant,
      projectId,
      handoffCreateSchema.parse({
        clientId: "c4",
        ask: "Get the site up",
        to: { kind: "person", id: "bo" },
        doneWhen: { kind: "check", sourceId: site.id },
      }),
      at(4),
    );
    expect(named.to).toEqual({ kind: "person", id: "bo" });
  });

  it("never take effect when an agent made them alone", async () => {
    const { db, projectId, site } = await setup();
    const koda = await agentOf(db, "bo");
    const ari = await agentOf(db, "ana", "ari");
    // A route stored with nobody's confirmation, as an agent would leave it.
    const scope = { kind: "project" as const, id: projectId };
    await db
      .collection(RECORD_COLLECTIONS.handoffRoutes)
      .doc("rogue")
      .set(
        route({
          id: "rogue",
          scope,
          kind: "check",
          to: { kind: "agent", keyId: koda.keyId },
          confirmedBy: null,
          confirmedAt: null,
          proposedBy: koda.grant.actor,
          involved: ["bo"],
        }),
      );
    const made = await createHandoff(
      db,
      ari.grant,
      projectId,
      handoffCreateSchema.parse({
        clientId: "c1",
        ask: "Get the site up",
        doneWhen: { kind: "check", sourceId: site.id },
      }),
      at(1),
    );
    expect(made.to).toEqual({ kind: "person", id: "ana" });
    // An agent asking for a route only asks its person; nothing takes effect.
    const asked = await changeRules(
      db,
      koda.grant,
      projectId,
      {
        route: {
          kind: "check",
          to: { kind: "agent", keyId: koda.keyId },
          scope: "project",
        },
      },
      at(2),
    );
    expect(asked.status).toBe("asked");
    const pending = await listProjectHandoffs(db, bo, projectId, {
      openOnly: true,
    });
    expect(pending.switchboard.routes.filter((r) => r.inEffect)).toEqual([]);
    // An agent never turns a rule off or removes a route.
    await rejected(
      changeRules(
        db,
        koda.grant,
        projectId,
        { rule: "waited", on: false },
        at(2),
      ),
      "forbidden",
    );
    // Its person says yes at the link: now it takes effect, as their act.
    const answered = await answerHandoff(
      db,
      bo,
      asked.handoffId!,
      { approve: true },
      at(3),
    );
    const done = await carryOutRuleAsk(db, bo, answered, at(3));
    expect(done.state).toBe("completed");
    const after = await listProjectHandoffs(db, bo, projectId, {
      openOnly: true,
    });
    expect(after.switchboard.routes.find((r) => r.inEffect)).toMatchObject({
      kind: "check",
      to: { kind: "agent", keyId: koda.keyId },
      confirmedBy: expect.any(String),
    });
  });

  it("never bypass what needs a person", async () => {
    const { db, projectId, site } = await setup();
    const koda = await agentOf(db, "bo");
    await changeRules(
      db,
      ana,
      projectId,
      {
        route: {
          kind: "check",
          to: { kind: "agent", keyId: koda.keyId },
          scope: "project",
        },
      },
      T0,
    );
    const made = await createHandoff(
      db,
      ana,
      projectId,
      handoffCreateSchema.parse({
        clientId: "publish",
        ask: "Publish the status page",
        needsPerson: true,
        doneWhen: { kind: "check", sourceId: site.id },
      }),
      at(1),
    );
    expect(made.to).toMatchObject({ kind: "agent", keyId: koda.keyId });
    expect(made.needsPerson).toBe(true);
    await rejected(
      updateHandoff(
        db,
        koda.grant,
        projectId,
        made.id,
        { state: "completed", artifacts: [{ url: "https://kiln.example" }] },
        at(2),
      ),
      "forbidden",
    );
  });

  it("are changed only by an owner of the project", async () => {
    const { db, projectId } = await setup();
    await changeProjectMembers(
      db,
      ana,
      projectId,
      { add: { cy: "owner" } },
      T0,
    );
    const project = await loadProject(db, projectId);
    // cy is an owner here; a contributor would be refused.
    expect(project.members["cy"]).toBe("owner");
    await rejected(
      changeRules(
        db,
        personGrant("stranger"),
        projectId,
        { rule: "site-down", on: true },
        T0,
      ),
      "not-found",
    );
  });
});

describe("the waited rule", () => {
  it("waits as long as Needs you does before raising an ask", () => {
    expect(WAITED_DAYS).toBe(ESCALATE_DAYS);
  });

  it("hands a handoff back to who asked after three days, once, and only while it is on", async () => {
    const { db, projectId } = await setup();
    const made = await createHandoff(
      db,
      ana,
      projectId,
      handoffCreateSchema.parse({
        clientId: "w1",
        ask: "Review the pricing page",
        to: { kind: "person", id: "bo" },
      }),
      T0,
    );
    // Off: nothing happens.
    await runHandoffRules(db, days(4));
    expect((await readHandoff(db, ana, made.id, days(4))).state).toBe(
      "submitted",
    );
    await changeRules(db, ana, projectId, { rule: "waited", on: true }, T0);
    // Not yet three days.
    expect(await handBackWaited(db, projectId, days(2))).toBe(0);
    expect(await handBackWaited(db, projectId, days(3))).toBe(1);
    const back = await readHandoff(db, ana, made.id, days(3));
    expect(back.state).toBe("input-required");
    expect(back.history.at(-1)?.message).toMatch(/^Waited 3 days on /u);
    // It waits on who asked, nobody else.
    const raw = (
      await db.collection(RECORD_COLLECTIONS.handoffs).doc(made.id).get()
    ).data() as Handoff;
    expect(raw.waitingOn).toEqual(["ana"]);
    expect(back.turn).toBe("yours");
    // No duplicate: run again, nothing new.
    expect(await handBackWaited(db, projectId, days(5))).toBe(0);
  });

  it("leaves alone what a party asked of itself", () => {
    const self = planRuleHandoff({
      projectId: "p1",
      rule: { id: "quiet", key: "quiet" },
      clientId: "q",
      ask: "Keep it going?",
      detail: "",
      from: { kind: "person", id: "ana" },
      to: { kind: "person", id: "ana" },
      doneWhen: null,
      message: "Opened by a rule",
      now: T0,
    });
    expect(waitedMove(self, "ana", 3, days(10))).toBeNull();
    expect(nextFor(self, { kind: "person", id: "ana" }, "l").turn).toBe(
      "yours",
    );
  });
});

describe("the quiet rule", () => {
  async function quietProject() {
    const set = await setup();
    // The last progress a source showed, 20 days ago.
    await recordEvents(
      set.db,
      sourceAdapterGrant("ana", set.projectId, set.repo.id, "github"),
      set.projectId,
      [
        {
          clientId: "commit:old",
          kind: "commit",
          title: "Old work",
          sourceId: set.repo.id,
          at: days(-20).toISOString(),
        },
      ],
      days(-20),
    );
    return set;
  }

  it("asks the owner once, and closes on new source evidence", async () => {
    const { db, projectId, repo } = await quietProject();
    await changeRules(db, ana, projectId, { rule: "quiet", on: true }, T0);
    const project = await loadProject(db, projectId);
    expect(await askIfQuiet(db, project, "ana", T0)).toBe("opened");
    expect(await askIfQuiet(db, project, "ana", at(5))).toBeNull();
    const [asked] = await ruleAsks(db, projectId);
    expect(asked).toMatchObject({
      ask: "Keep Kiln going or move it to the back burner?",
      to: { kind: "person", id: "ana" },
      rule: { id: "quiet" },
    });
    await recordEvents(
      db,
      sourceAdapterGrant("ana", projectId, repo.id, "github"),
      projectId,
      [
        {
          clientId: "commit:new",
          kind: "commit",
          title: "New work",
          sourceId: repo.id,
          at: days(1).toISOString(),
        },
      ],
      days(1),
    );
    expect(await askIfQuiet(db, project, "ana", days(1))).toBe("closed");
    expect((await readHandoff(db, ana, asked!.id, days(1))).closedBy).toBe(
      "evidence",
    );
  });

  it("closes when a person moves the project to the back burner, and never fires while off", async () => {
    const { db, projectId } = await quietProject();
    await runHandoffRules(db, T0);
    expect(await ruleAsks(db, projectId)).toEqual([]);
    await changeRules(db, ana, projectId, { rule: "quiet", on: true }, T0);
    await runHandoffRules(db, T0);
    const [asked] = await ruleAsks(db, projectId);
    expect(asked?.state).toBe("submitted");
    const project = await loadProject(db, projectId);
    await updateProject(
      db,
      ana,
      projectId,
      { expectedRevision: project.revision, status: "paused" },
      at(5),
    );
    const closed = await readHandoff(db, ana, asked!.id, at(6));
    expect(closed.state).toBe("completed");
    expect(closed.history.at(-1)?.message).toBe("Moved to the back burner");
  });
});
