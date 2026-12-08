import type {
  Actor,
  RecordEvent,
  RecordLoop,
  RecordProject,
  RecordSource,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  applyBriefOp,
  assignLoop,
  authorize,
  authorizeLoopAction,
  changeMembers,
  claimLoop,
  closeLoop,
  contentHash,
  foldState,
  nextStageOf,
  planEvent,
  publicView,
  RecordRuleBroken,
  releaseLoop,
  sourceKey,
  storedEventId,
  trendWith,
  withoutPerson,
  type ActorGrant,
} from "./core";

const now = new Date("2026-12-06T12:00:00.000Z");
const ana: Actor = { kind: "person", id: "ana" };
const ben: Actor = { kind: "person", id: "ben" };
const koda: Actor = {
  kind: "agent",
  keyId: "koda01",
  holderId: "ana",
  label: "koda",
};
const swarm: Actor = {
  kind: "agent",
  keyId: "swarm1",
  holderId: "ben",
  label: "swarm",
};

function project(overrides: Partial<RecordProject> = {}): RecordProject {
  return {
    id: "p1",
    name: "RodentRadar",
    line: "",
    status: "active",
    visibility: "private",
    members: {
      ana: "owner",
      ben: "owner",
      cleo: "owner",
      guest: "viewer",
    },
    memberIds: ["ana", "ben", "cleo", "guest"],
    createdAt: "2026-11-01T00:00:00.000Z",
    createdBy: ana,
    updatedAt: "2026-11-01T00:00:00.000Z",
    revision: 1,
    groups: [],
    // Scope tests below see every action; the levels have their own tests.
    brief: { version: 1, lines: [], boundaries: {} },
    ...overrides,
  };
}
const person = (id: string): ActorGrant => ({
  actor: { kind: "person", id },
  principalId: id,
  scopes: "person",
  projectIds: null,
});
const key = (
  scopes: ActorGrant["scopes"],
  projectIds: string[] | null = null,
): ActorGrant => ({ actor: koda, principalId: "ana", scopes, projectIds });

function expectRule(fn: () => void, code: RecordRuleBroken["code"]) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RecordRuleBroken);
    expect((error as RecordRuleBroken).code).toBe(code);
    return;
  }
  throw new Error("expected a broken rule");
}

describe("authorize", () => {
  it("treats every owner the same and lets viewers only read", () => {
    for (const uid of ["ana", "ben", "cleo"]) {
      expect(() => authorize(person(uid), project(), "manage")).not.toThrow();
      expect(() => authorize(person(uid), project(), "publish")).not.toThrow();
    }
    expect(() => authorize(person("guest"), project(), "read")).not.toThrow();
    expectRule(
      () => authorize(person("guest"), project(), "record"),
      "forbidden",
    );
    expectRule(
      () => authorize(person("stranger"), project(), "read"),
      "not-found",
    );
  });

  it("limits a key to its scopes and projects, and never lets it publish or change people", () => {
    expect(() =>
      authorize(key(["read", "record"]), project(), "record"),
    ).not.toThrow();
    expectRule(
      () => authorize(key(["read"]), project(), "record"),
      "forbidden",
    );
    expectRule(
      () =>
        authorize(
          key(["read", "record", "loops", "sources", "manage"]),
          project(),
          "publish",
        ),
      "forbidden",
    );
    expectRule(
      () =>
        authorize(
          key(["read", "record", "loops", "sources", "manage"]),
          project(),
          "members",
        ),
      "forbidden",
    );
    expectRule(
      () => authorize(key(["read"], ["other"]), project(), "read"),
      "not-found",
    );
  });

  it("drops a key's access the moment its holder leaves the project", () => {
    const left = project({ members: { ben: "owner" }, memberIds: ["ben"] });
    expectRule(() => authorize(key(["read"]), left, "read"), "not-found");
  });
});

describe("sourceKey", () => {
  it("gives one identity to every spelling of a repo", () => {
    const expected = "repo:github.com/rhinehart514/rodentradar";
    for (const ref of [
      "rhinehart514/RodentRadar",
      "https://github.com/rhinehart514/RodentRadar",
      "https://github.com/rhinehart514/RodentRadar.git",
      "git@github.com:rhinehart514/RodentRadar.git",
      "https://www.github.com/rhinehart514/rodentradar/",
    ]) {
      expect(sourceKey("repo", ref)).toBe(expected);
    }
  });

  it("collapses scheme and www on sites and rejects junk", () => {
    expect(sourceKey("site", "https://www.RodentRadar.com/pricing")).toBe(
      "site:rodentradar.com",
    );
    expect(sourceKey("site", "rodentradar.com")).toBe("site:rodentradar.com");
    expect(sourceKey("device", "  EntryPing Unit 7 ")).toBe(
      "device:entryping unit 7",
    );
    expectRule(() => sourceKey("repo", "not a repo"), "invalid");
  });
});

describe("event ids", () => {
  it("are stable per actor and clientId, and separate per key", () => {
    expect(storedEventId("p1", koda, "run-1")).toBe(
      storedEventId("p1", koda, "run-1"),
    );
    expect(storedEventId("p1", koda, "run-1")).not.toBe(
      storedEventId("p1", swarm, "run-1"),
    );
    expect(storedEventId("p1", koda, "run-1")).not.toBe(
      storedEventId("p2", koda, "run-1"),
    );
  });

  it("survive a key rotation: an agent is its holder and name, not its key", () => {
    const rotated: Actor = { ...koda, keyId: "koda02" };
    expect(storedEventId("p1", rotated, "run-1")).toBe(
      storedEventId("p1", koda, "run-1"),
    );
  });

  it("hash content so a reused clientId with new words is caught", () => {
    const base = { clientId: "a", kind: "note" as const, title: "Shipped" };
    expect(contentHash(base)).toBe(contentHash({ ...base }));
    expect(contentHash(base)).not.toBe(
      contentHash({ ...base, title: "Shipped v2" }),
    );
  });
});

const noSources = new Map<string, RecordSource>();
const plan = (
  actor: Actor,
  event: Parameters<typeof planEvent>[0]["event"],
  resolvable: RecordLoop | null = null,
  sources = noSources,
) => planEvent({ projectId: "p1", actor, event, now, sources, resolvable });

describe("planEvent", () => {
  it("opens a loop anyone can take for a finding, and one only a person can close for a question", () => {
    const finding = plan(koda, {
      clientId: "f1",
      kind: "finding",
      title: "Checkout returns 500",
    });
    expect(finding.opens).toMatchObject({
      kind: "finding",
      needs: "any",
      state: "open",
    });
    const question = plan(koda, {
      clientId: "q1",
      kind: "question",
      title: "Raise price to $49?",
    });
    expect(question.opens).toMatchObject({ needs: "person" });
  });

  it("turns an agent's decision into a proposal a person must close", () => {
    const proposal = plan(koda, {
      clientId: "d1",
      kind: "decision",
      title: "Drop the free tier",
    });
    expect(proposal.opens).toMatchObject({ kind: "decision", needs: "person" });
    const made = plan(ana, {
      clientId: "d2",
      kind: "decision",
      title: "Drop the free tier",
    });
    expect(made.opens).toBeNull();
  });

  it("lets only a person resolve a person loop", () => {
    const loop = plan(koda, {
      clientId: "d1",
      kind: "decision",
      title: "Drop the free tier",
    }).opens!;
    expectRule(
      () =>
        plan(
          swarm,
          {
            clientId: "x",
            kind: "decision",
            title: "Agreed",
            resolves: loop.id,
          },
          loop,
        ),
      "forbidden",
    );
    expect(
      plan(
        ben,
        { clientId: "x", kind: "decision", title: "Agreed", resolves: loop.id },
        loop,
      ).closes,
    ).toEqual({ loopId: loop.id });
  });

  it("enforces who writes each kind, data shapes, sources and dates", () => {
    expectRule(
      () => plan(ana, { clientId: "c", kind: "commit", title: "abc" }),
      "forbidden",
    );
    expectRule(
      () => plan(koda, { clientId: "o", kind: "order", title: "Order" }),
      "forbidden",
    );
    expectRule(
      () => plan(koda, { clientId: "l", kind: "loop", title: "x" }),
      "invalid",
    );
    expectRule(
      () => plan(koda, { clientId: "m", kind: "measure", title: "MRR" }),
      "invalid",
    );
    expectRule(
      () =>
        plan(koda, { clientId: "n", kind: "note", title: "x", data: { a: 1 } }),
      "invalid",
    );
    expectRule(
      () =>
        plan(koda, {
          clientId: "s",
          kind: "note",
          title: "x",
          sourceId: "nope",
        }),
      "invalid",
    );
    expectRule(
      () =>
        plan(koda, {
          clientId: "t",
          kind: "note",
          title: "x",
          at: "2027-01-01T00:00:00.000Z",
        }),
      "invalid",
    );
  });

  it("keys superseding kinds by name and source, and expires focus", () => {
    const a = plan(koda, {
      clientId: "1",
      kind: "check",
      title: "Smoke",
      data: { name: "smoke", result: "fail" },
    });
    const b = plan(swarm, {
      clientId: "2",
      kind: "check",
      title: "Smoke",
      data: { name: "smoke", result: "pass" },
    });
    expect(a.event.supersedeKey).toBe(b.event.supersedeKey);
    const focus = plan(koda, {
      clientId: "3",
      kind: "focus",
      title: "On checkout",
      data: { paths: ["app/checkout"] },
    });
    expect(focus.event.expiresAt).toBe("2026-12-06T12:30:00.000Z");
  });

  it("starts every event private and attributes agents to their holder", () => {
    const note = plan(koda, {
      clientId: "1",
      kind: "note",
      title: "Deployed pricing page",
    });
    expect(note.event.published).toBe(false);
    expect(note.event.holderId).toBe("ana");
  });
});

describe("loops", () => {
  const open = plan(koda, {
    clientId: "f1",
    kind: "finding",
    title: "Checkout 500",
  }).opens!;

  it("give a claim to one actor at a time, and lapse on their own", () => {
    const held = claimLoop(open, koda, now, 30);
    expectRule(() => claimLoop(held, swarm, now, 30), "taken");
    const later = new Date(now.getTime() + 31 * 60_000);
    expect(claimLoop(held, swarm, later, 30).claim?.actor).toEqual(swarm);
    expect(claimLoop(held, koda, now, 60).claim?.until).toBe(
      "2026-12-06T13:00:00.000Z",
    );
  });

  it("close only for the holder or a person, and stay closed", () => {
    const held = claimLoop(open, koda, now, 30);
    expectRule(() => closeLoop(held, swarm, now, "done", []), "taken");
    const closed = closeLoop(held, koda, now, "done", ["e1"]);
    expect(closed).toMatchObject({
      state: "closed",
      outcome: "done",
      evidence: ["e1"],
      claim: null,
    });
    expectRule(() => closeLoop(closed, ana, now, "done", []), "conflict");
    expect(closeLoop(held, ana, now, "dropped", []).closedBy).toEqual(ana);
  });

  it("release only for the holder", () => {
    const held = claimLoop(open, koda, now, 30);
    expectRule(() => releaseLoop(held, swarm, now), "conflict");
    expect(releaseLoop(held, koda, now)).toMatchObject({
      state: "open",
      claim: null,
    });
  });
});

describe("membership", () => {
  it("keeps at least one owner and archives a project its last owner leaves", () => {
    expectRule(
      () => changeMembers({ members: { ana: "owner" } }, { remove: ["ana"] }),
      "conflict",
    );
    expect(
      changeMembers(
        { members: { ana: "owner" } },
        { add: { ben: "owner" }, remove: ["ana"] },
      ),
    ).toEqual({ ben: "owner" });
    const lone = project({
      members: { ana: "owner", guest: "viewer" },
      memberIds: ["ana", "guest"],
      visibility: "public",
    });
    expect(withoutPerson(lone, "ana")).toMatchObject({
      status: "archived",
      visibility: "private",
      memberIds: ["guest"],
    });
    expect(withoutPerson(project(), "ana")).toMatchObject({
      status: "active",
      memberIds: ["ben", "cleo", "guest"],
    });
  });
});

describe("foldState", () => {
  const repo: RecordSource = {
    id: "s1",
    projectId: "p1",
    kind: "repo",
    key: "repo:github.com/a/b",
    label: "a/b",
    url: null,
    countsPublicly: false,
    attachedBy: ana,
    attachedAt: "2026-11-01T00:00:00.000Z",
  };
  const ev = (actor: Actor, input: Parameters<typeof planEvent>[0]["event"]) =>
    plan(actor, input, null, new Map([["s1", repo]])).event;

  it("computes stage from evidence and keeps private evidence off the public stage", () => {
    const events = [
      ev(koda, {
        clientId: "1",
        kind: "deploy",
        title: "v1 live",
        sourceId: "s1",
      }),
      ev(
        { kind: "source", sourceId: "s1", adapter: "stripe" },
        {
          clientId: "2",
          kind: "order",
          title: "Order",
          data: { amount: 195, currency: "USD", live: true },
        },
      ),
    ];
    const state = foldState({
      project: project(),
      sources: [repo],
      events,
      openLoops: [],
      now,
    });
    expect(state.stage).toBe("paid");
    expect(state.publicStage).toBe("idea");
  });

  it("raises the public stage only on what a public source itself wrote", () => {
    const shown = { ...repo, countsPublicly: true };
    const typed = plan(
      koda,
      { clientId: "t", kind: "deploy", title: "v1 live", sourceId: "s1" },
      null,
      new Map([["s1", shown]]),
    ).event;
    const fold = (events: (typeof typed)[]) =>
      foldState({
        project: project(),
        sources: [shown],
        events,
        openLoops: [],
        now,
      }).publicStage;
    const attachedOnly = fold([]);
    expect(fold([typed])).toBe(attachedOnly);
    const fromSource = plan(
      { kind: "source", sourceId: "s1", adapter: "github" },
      { clientId: "s", kind: "deploy", title: "v1 live", sourceId: "s1" },
      null,
      new Map([["s1", shown]]),
    ).event;
    expect(fold([fromSource])).not.toBe(attachedOnly);
  });

  it("raises Building on a commit the repository wrote, never on the repository alone", () => {
    const shown = { ...repo, countsPublicly: true };
    const fold = (events: RecordEvent[]) =>
      foldState({
        project: project(),
        sources: [shown],
        events,
        openLoops: [],
        now,
      });
    expect(fold([]).stage).toBe("idea");
    expect(fold([]).publicStage).toBe("idea");
    const read = plan(
      { kind: "source", sourceId: "s1", adapter: "github" },
      {
        clientId: "commit:abc",
        kind: "commit",
        title: "Add checkout",
        sourceId: "s1",
      },
      null,
      new Map([["s1", shown]]),
    ).event;
    expect(fold([read]).publicStage).toBe("building");
    // An agent can say it committed; only the repository's own read counts in public.
    const said = plan(
      koda,
      { clientId: "c", kind: "commit", title: "Add checkout", sourceId: "s1" },
      null,
      new Map([["s1", shown]]),
    ).event;
    expect(fold([said]).publicStage).toBe("idea");
  });

  it("puts only what needs a person, serious work nobody took and failures in front of people", () => {
    const fresh = plan(koda, {
      clientId: "a",
      kind: "finding",
      title: "Fresh",
      data: { severity: "high" },
    }).opens!;
    const stale = {
      ...plan(koda, {
        clientId: "b",
        kind: "finding",
        title: "Stale",
        data: { severity: "high" },
      }).opens!,
      openedAt: "2026-11-20T00:00:00.000Z",
    };
    // Old but minor: agent exhaust stays in the work list, never in front of a person.
    const minor = {
      ...plan(koda, {
        clientId: "m",
        kind: "finding",
        title: "Minor",
        data: { severity: "low" },
      }).opens!,
      openedAt: "2026-11-20T00:00:00.000Z",
    };
    const ask = plan(koda, {
      clientId: "c",
      kind: "question",
      title: "Price?",
    }).opens!;
    const failing = ev(koda, {
      clientId: "d",
      kind: "check",
      title: "Smoke",
      data: { name: "smoke", result: "fail" },
    });
    const fixed = {
      ...ev(swarm, {
        clientId: "e",
        kind: "check",
        title: "Smoke",
        data: { name: "smoke", result: "pass" },
      }),
      at: "2026-12-06T12:01:00.000Z",
    };
    const state = foldState({
      project: project(),
      sources: [],
      events: [failing, fixed],
      openLoops: [fresh, stale, minor, ask],
      now,
    });
    expect(state.attention.map((a) => a.why).sort()).toEqual([
      "needs-person",
      "quiet",
      "unclaimed",
    ]);
    expect(state.failingChecks).toEqual([]);
    expect(state.open).toEqual({ any: 3, person: 1, claimed: 0 });
  });

  it("never raises an alarm for a simulated check, and names short checks as acronyms", () => {
    const opinion = ev(koda, {
      clientId: "b",
      kind: "check",
      title: "Board",
      data: { name: "board", result: "fail", simulated: true },
    });
    const seo = ev(koda, {
      clientId: "s",
      kind: "check",
      title: "SEO",
      data: { name: "seo", result: "fail", simulated: false },
    });
    const state = foldState({
      project: project(),
      sources: [],
      events: [opinion, seo],
      openLoops: [],
      now,
    });
    expect(state.failingChecks.map((c) => c.name)).toEqual(["seo"]);
    expect(state.attention.find((a) => a.why === "failing")?.title).toBe(
      "SEO check is failing",
    );
  });

  it("forgets expired focus and lists agents active today", () => {
    const focus = {
      ...ev(koda, {
        clientId: "f",
        kind: "focus",
        title: "x",
        data: { paths: [] },
      }),
      expiresAt: "2026-12-06T11:00:00.000Z",
    };
    const note = ev(swarm, {
      clientId: "n",
      kind: "note",
      title: "Fixed checkout",
    });
    const state = foldState({
      project: project(),
      sources: [],
      events: [focus, note],
      openLoops: [],
      now,
    });
    expect(state.activeAgents.map((a) => a.label)).toEqual(["swarm"]);
    expect(state.quiet).toBe(false);
  });
});

describe("foldState for the workbench", () => {
  const site: RecordSource = {
    id: "s2",
    projectId: "p1",
    kind: "site",
    key: "site:example.com",
    label: "https://example.com",
    url: "https://example.com",
    countsPublicly: false,
    attachedBy: ana,
    attachedAt: "2026-11-01T00:00:00.000Z",
  };
  const ev = (actor: Actor, input: Parameters<typeof planEvent>[0]["event"]) =>
    plan(actor, input, null, new Map([["s2", site]])).event;

  it("carries a finding's severity onto its loop, and leaves it off when unsaid", () => {
    const rated = plan(koda, {
      clientId: "f",
      kind: "finding",
      title: "No password reset",
      data: { severity: "high" },
    });
    expect(rated.opens?.severity).toBe("high");
    const unrated = plan(koda, { clientId: "g", kind: "finding", title: "x" });
    expect(unrated.opens).not.toHaveProperty("severity");
    expectRule(
      () =>
        plan(koda, {
          clientId: "h",
          kind: "finding",
          title: "x",
          data: { severity: "urgent" },
        }),
      "invalid",
    );
  });

  it("counts open work by severity, names the newest task and who holds it", () => {
    const high = plan(koda, {
      clientId: "a",
      kind: "finding",
      title: "A",
      data: { severity: "high" },
    }).opens!;
    const loose = plan(koda, {
      clientId: "b",
      kind: "finding",
      title: "B",
    }).opens!;
    const older = {
      ...plan(ana, { clientId: "c", kind: "task", title: "Old step" }).opens!,
      openedAt: "2026-12-01T00:00:00.000Z",
    };
    const newest = {
      ...plan(ana, { clientId: "d", kind: "task", title: "Ship pricing" })
        .opens!,
      state: "claimed" as const,
      claim: { actor: swarm, until: "2026-12-06T13:00:00.000Z" },
    };
    const state = foldState({
      project: project(),
      sources: [],
      events: [],
      openLoops: [high, loose, older, newest],
      now,
    });
    expect(state.openBySeverity).toMatchObject({ high: 1, unrated: 3 });
    expect(state.next).toMatchObject({
      title: "Ship pricing",
      claimedBy: swarm,
    });
  });

  it("keeps the newest result of every check, real ones first, and reads a site that passes as live", () => {
    const seo = ev(koda, {
      clientId: "s",
      kind: "check",
      title: "SEO audit: 92",
      data: { name: "seo", result: "pass" },
    });
    const board = ev(koda, {
      clientId: "b",
      kind: "check",
      title: "Board: fund",
      data: { name: "board", result: "pass", simulated: true },
    });
    const state = foldState({
      project: project(),
      sources: [site],
      events: [board, seo],
      openLoops: [],
      now,
    });
    expect(state.checks.map((c) => [c.name, c.simulated])).toEqual([
      ["seo", false],
      ["board", true],
    ]);
    expect(state.stage).toBe("live");
    expect(state.sources).toEqual([
      { kind: "site", label: "https://example.com" },
    ]);
    // An opinion alone never makes a project live.
    expect(
      foldState({
        project: project(),
        sources: [site],
        events: [board],
        openLoops: [],
        now,
      }).stage,
    ).toBe("idea");
  });

  it("counts two weeks of activity by the day each thing happened", () => {
    const today = ev(ana, { clientId: "t", kind: "note", title: "Today" });
    const lastWeek = ev(ana, {
      clientId: "w",
      kind: "note",
      title: "Last week",
      at: "2026-11-29T12:00:00.000Z",
    });
    const longAgo = ev(ana, {
      clientId: "l",
      kind: "note",
      title: "Long ago",
      at: "2026-10-01T12:00:00.000Z",
    });
    const state = foldState({
      project: project(),
      sources: [],
      events: [today, lastWeek, longAgo],
      openLoops: [],
      now,
    });
    expect(state.activity).toHaveLength(14);
    expect(state.activity[13]).toBe(1);
    expect(state.activity[6]).toBe(1);
    expect(state.activity.reduce((a, b) => a + b, 0)).toBe(2);
  });
});

describe("publicView", () => {
  it("shows nothing of a private project and only published, publishable events of a public one", () => {
    const state = foldState({
      project: project(),
      sources: [],
      events: [],
      openLoops: [],
      now,
    });
    expect(publicView({ project: project(), state, events: [] })).toBeNull();
    const shown = plan(ana, {
      clientId: "1",
      kind: "release",
      title: "v2",
    }).event;
    const hidden = plan(ana, {
      clientId: "2",
      kind: "note",
      title: "Private thought",
    }).event;
    const finding = {
      ...plan(koda, { clientId: "3", kind: "finding", title: "Bug" }).event,
      published: true,
    };
    const view = publicView({
      project: project({ visibility: "public" }),
      state,
      events: [{ ...shown, published: true }, hidden, finding],
    });
    expect(view?.updates.map((u) => u.title)).toEqual(["v2"]);
  });
});

const site: RecordSource = {
  id: "s9",
  projectId: "p1",
  kind: "site",
  key: "site:example.com",
  label: "https://example.com",
  url: "https://example.com",
  countsPublicly: false,
  attachedBy: ana,
  attachedAt: "2026-11-01T00:00:00.000Z",
};
const deployEvent = plan(koda, {
  clientId: "d",
  kind: "deploy",
  title: "v1 live",
}).event;

describe("what agents may do", () => {
  const all = key(["read", "record", "loops", "sources", "manage"]);

  it("lets an agent take its own work, what it was handed and other agents' work, never a person's unhanded work", () => {
    const mine = plan(koda, {
      clientId: "a",
      kind: "finding",
      title: "Mine",
    }).opens!;
    const theirs = plan(swarm, {
      clientId: "b",
      kind: "finding",
      title: "Theirs",
    }).opens!;
    const persons = plan(ana, {
      clientId: "c",
      kind: "task",
      title: "Ana's",
    }).opens!;
    authorizeLoopAction(koda, mine);
    authorizeLoopAction(koda, theirs);
    expectRule(() => authorizeLoopAction(koda, persons), "forbidden");
    // Handed over, it's the agent's to do.
    authorizeLoopAction(
      koda,
      assignLoop(persons, { holderId: "ana", label: "koda" }),
    );
    // Handed to someone else, it stays theirs.
    expectRule(
      () =>
        authorizeLoopAction(
          koda,
          assignLoop(theirs, { holderId: "ben", label: "swarm" }),
        ),
      "taken",
    );
    authorizeLoopAction(ana, persons);
  });

  it("turns away an agent's write from an older brief, never a read", () => {
    const newer = project({ brief: { version: 4, lines: [], boundaries: {} } });
    authorize({ ...all, briefVersion: 4 }, newer, "record");
    authorize({ ...all, briefVersion: 2 }, newer, "read");
    expectRule(
      () => authorize({ ...all, briefVersion: 2 }, newer, "record"),
      "conflict",
    );
    // Not citing a version is allowed; the page shows which version it read.
    authorize(all, newer, "record");
  });
});

describe("the brief", () => {
  const empty = { version: 1, lines: [], boundaries: {} } as const;
  let n = 0;
  const id = () => `l${(n += 1)}`;

  it("lets people write and agents only propose, and moves the version only for kept changes", () => {
    const written = applyBriefOp(
      empty,
      { op: "write", section: "problem", text: "Pills get missed" },
      ana,
      now,
      id,
    );
    expect(written.brief.version).toBe(2);
    expect(written.brief.lines[0]).toMatchObject({
      section: "problem",
      state: "kept",
      by: ana,
    });
    expectRule(
      () =>
        applyBriefOp(
          written.brief,
          { op: "write", section: "who", text: "Carers" },
          koda,
          now,
          id,
        ),
      "forbidden",
    );
    const proposed = applyBriefOp(
      written.brief,
      {
        op: "propose",
        section: "who",
        text: "Adult children",
        reason: "From 3 interviews",
      },
      koda,
      now,
      id,
    );
    expect(proposed.brief.version).toBe(2);
    const line = proposed.brief.lines.find((l) => l.state === "proposed")!;
    expect(line).toMatchObject({ by: koda, reason: "From 3 interviews" });
    // The same proposal twice is one.
    expect(
      applyBriefOp(
        proposed.brief,
        { op: "propose", section: "who", text: "Adult children" },
        koda,
        now,
        id,
      ).brief,
    ).toBe(proposed.brief);
    const accepted = applyBriefOp(
      proposed.brief,
      { op: "accept", lineId: line.id },
      ana,
      now,
      id,
    );
    expect(accepted.brief.version).toBe(3);
    expect(accepted.brief.lines.find((l) => l.id === line.id)).toMatchObject({
      state: "kept",
      by: ana,
      proposedBy: koda,
    });
    expectRule(
      () =>
        applyBriefOp(
          accepted.brief,
          { op: "accept", lineId: line.id },
          ana,
          now,
          id,
        ),
      "invalid",
    );
    const dismissed = applyBriefOp(
      proposed.brief,
      { op: "dismiss", lineId: line.id },
      ana,
      now,
      id,
    );
    expect(dismissed.brief.lines).toHaveLength(1);
    expect(dismissed.brief.version).toBe(2);
  });

  it("edits and removes a line in place", () => {
    const one = applyBriefOp(
      empty,
      { op: "write", section: "price", text: "$10" },
      ana,
      now,
      id,
    ).brief;
    const lineId = one.lines[0]!.id;
    const edited = applyBriefOp(
      one,
      { op: "write", section: "price", text: "$12/mo", lineId },
      ben,
      now,
      id,
    ).brief;
    expect(edited.lines).toEqual([
      expect.objectContaining({ id: lineId, text: "$12/mo", by: ben }),
    ]);
    expect(
      applyBriefOp(
        edited,
        { op: "write", section: "price", text: "", lineId },
        ana,
        now,
        id,
      ).brief.lines,
    ).toEqual([]);
    expectRule(
      () =>
        applyBriefOp(
          edited,
          { op: "write", section: "price", text: "x", lineId: "gone" },
          ana,
          now,
          id,
        ),
      "not-found",
    );
  });

  it("lets only a person set a boundary, and returns it to the stage's default", () => {
    const tight = applyBriefOp(
      empty,
      { op: "boundary", surface: "repo", setting: "ask" },
      ana,
      now,
      id,
    ).brief;
    expect(tight).toMatchObject({ version: 2, boundaries: { repo: "ask" } });
    expectRule(
      () =>
        applyBriefOp(
          tight,
          { op: "boundary", surface: "repo", setting: "free" },
          koda,
          now,
          id,
        ),
      "forbidden",
    );
    expect(
      applyBriefOp(
        tight,
        { op: "boundary", surface: "repo", setting: null },
        ana,
        now,
        id,
      ).brief.boundaries,
    ).toEqual({});
  });

  it("sets boundaries by stage, and a paused project lets nothing be touched", () => {
    const at = (
      stage: "idea" | "live",
      status: "active" | "paused" = "active",
      boundaries = {},
    ) =>
      foldState({
        project: project({
          status,
          brief: { version: 1, lines: [], boundaries },
        }),
        sources: stage === "live" ? [site] : [],
        events: stage === "live" ? [deployEvent] : [],
        openLoops: [],
        now,
      }).boundaries;
    expect(at("idea")).toMatchObject({
      repo: "free",
      money: "never",
      outreach: "ask",
    });
    expect(at("live")).toMatchObject({
      repo: "undo",
      site: "undo",
      money: "ask",
      users: "never",
    });
    expect(at("live", "active", { money: "never" }).money).toBe("never");
    expect(Object.values(at("live", "paused", { repo: "free" }))).toEqual(
      Array(6).fill("never"),
    );
  });
});

describe("the next stage", () => {
  it("lists what's left: lines only a person writes, and the evidence agents bring", () => {
    const brief = {
      version: 2,
      lines: [
        {
          id: "x",
          section: "making" as const,
          text: "A pill clicker",
          by: ana,
          at: now.toISOString(),
          state: "kept" as const,
        },
      ],
      boundaries: {},
    };
    const critical = {
      ...plan(koda, {
        clientId: "c",
        kind: "finding",
        title: "Docroot lists files",
        data: { severity: "critical" },
      }).opens!,
      severity: "critical" as const,
    };
    const next = nextStageOf(
      project({ brief }),
      "building",
      [site],
      [critical],
    )!;
    expect(next.to).toBe("live");
    expect(next.items.map((i) => [i.label, i.done, i.who])).toEqual([
      ["What you're making", true, "you"],
      ["What you promise users", false, "you"],
      ["A site linked", true, "agents"],
      ["The site passes a real check", false, "agents"],
      ["Critical: Docroot lists files", false, "agents"],
    ]);
    expect(next.items[4]!.loopId).toBe(critical.id);
    expect(
      nextStageOf(project({ status: "paused" }), "building", [], []),
    ).toBeNull();
    expect(nextStageOf(project(), "paid", [], [])).toBeNull();
  });
});

describe("handoffs", () => {
  it("keeps an item handed to one agent away from every other agent", () => {
    const loop = assignLoop(
      plan(ana, { clientId: "t", kind: "task", title: "Fix headers" }).opens!,
      { holderId: "ben", label: "swarm" },
    );
    expectRule(() => claimLoop(loop, koda, now, 30), "taken");
    expect(claimLoop(loop, swarm, now, 30).claim?.actor).toEqual(swarm);
    // A person can always step in.
    expect(claimLoop(loop, ana, now, 30).state).toBe("claimed");
    // Handed to Ben himself: any of Ben's agents may take it.
    const toBen = assignLoop(loop, { holderId: "ben", label: null });
    expect(claimLoop(toBen, swarm, now, 30).state).toBe("claimed");
    expectRule(() => claimLoop(toBen, koda, now, 30), "taken");
  });

  it("starts a new hand fresh and never hands a person's question to an agent", () => {
    const task = plan(ana, {
      clientId: "t",
      kind: "task",
      title: "Ship",
    }).opens!;
    const held = claimLoop(task, koda, now, 30);
    const handed = assignLoop(held, { holderId: "ben", label: "swarm" });
    expect(handed.state).toBe("open");
    expect(handed.claim).toBeNull();
    const question = plan(koda, {
      clientId: "q",
      kind: "question",
      title: "Price?",
    }).opens!;
    expectRule(
      () => assignLoop(question, { holderId: "ben", label: "swarm" }),
      "invalid",
    );
    expect(
      assignLoop(question, { holderId: "ben", label: null }).assignee,
    ).toEqual({
      holderId: "ben",
      label: null,
    });
  });

  it("opens a skill run's task already handed to its runner", () => {
    const opened = plan(ana, {
      clientId: "run-r1",
      kind: "task",
      title: "Run seo",
      data: {
        run: { id: "r1", skill: "seo" },
        assignee: { holderId: "ben", label: "swarm" },
      },
    }).opens!;
    expect(opened.run).toEqual({ id: "r1", skill: "seo" });
    expect(opened.assignee).toEqual({ holderId: "ben", label: "swarm" });
  });
});

describe("trends", () => {
  it("keeps one line per day, today's rewritten, and counts work opened and closed", () => {
    const opened = plan(koda, {
      clientId: "f",
      kind: "finding",
      title: "Broken",
      data: { severity: "critical" },
    });
    const state = foldState({
      project: project(),
      sources: [],
      events: [opened.event],
      openLoops: [opened.opens!],
      now,
    });
    expect(state.flow.opened.at(-1)).toBe(1);
    const first = trendWith([], state, now);
    const again = trendWith(first, state, now);
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ day: "2026-12-06", open: 1, serious: 1 });
    const tomorrow = new Date(now.getTime() + 86_400_000);
    expect(trendWith(again, state, tomorrow).map((d) => d.day)).toEqual([
      "2026-12-06",
      "2026-12-07",
    ]);
  });
});
