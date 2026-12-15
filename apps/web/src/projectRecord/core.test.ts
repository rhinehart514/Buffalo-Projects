import {
  EVENT_KIND_RULES,
  eventKindSchema,
  isRetiredKind,
  type Actor,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  applyBriefOp,
  authorize,
  changeMembers,
  contentHash,
  foldState,
  nextStageOf,
  planEvent,
  publicView,
  RecordRuleBroken,
  releaseCounts,
  sourceKey,
  storedEventId,
  storedTrendDay,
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
          key(["read", "record", "sources", "manage"]),
          project(),
          "publish",
        ),
      "forbidden",
    );
    expectRule(
      () =>
        authorize(
          key(["read", "record", "sources", "manage"]),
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

  it("gives a stored loops scope nothing beyond read and record", () => {
    const old = key(["read", "record", "loops"]);
    expect(() => authorize(old, project(), "read")).not.toThrow();
    expect(() => authorize(old, project(), "record")).not.toThrow();
    expectRule(() => authorize(old, project(), "sources"), "forbidden");
    expectRule(() => authorize(old, project(), "manage"), "forbidden");
    expectRule(() => authorize(key(["loops"]), project(), "read"), "forbidden");
    expectRule(
      () => authorize(key(["loops"]), project(), "record"),
      "forbidden",
    );
  });

  it("never refuses a write for the brief's version", () => {
    const newer = project({ brief: { version: 9, lines: [], boundaries: {} } });
    expect(() =>
      authorize(key(["read", "record"]), newer, "record"),
    ).not.toThrow();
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
  sources = noSources,
) => planEvent({ projectId: "p1", actor, event, now, sources });

describe("planEvent", () => {
  it("names the wrong fields when a measure's data is incomplete", () => {
    expect(() =>
      plan(koda, {
        clientId: "m",
        kind: "measure",
        title: "Users",
        data: { name: "users" },
      }),
    ).toThrow(/measure needs its data fields \(value: /u);
  });

  it.each(eventKindSchema.options.filter(isRetiredKind))(
    "refuses a %s from anyone, naming what to do instead",
    (kind) => {
      for (const actor of [ana, koda]) {
        try {
          plan(actor, { clientId: "r", kind, title: "Old habit" });
          throw new Error("expected a refusal");
        } catch (error) {
          expect(error).toMatchObject({
            code: "invalid",
            message: EVENT_KIND_RULES[kind].retired,
          });
        }
      }
    },
  );

  it("leaves decisions to people and never opens a loop", () => {
    expect(() =>
      plan(koda, {
        clientId: "d1",
        kind: "decision",
        title: "Drop the free tier",
      }),
    ).toThrow("Only a person records a decision; record a note instead");
    const decided = plan(ana, {
      clientId: "d1",
      kind: "decision",
      title: "Drop the free tier",
    });
    expect(decided).toMatchObject({ kind: "decision", loopId: null });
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
    expect(a.supersedeKey).toBe(b.supersedeKey);
    const focus = plan(koda, {
      clientId: "3",
      kind: "focus",
      title: "On checkout",
      data: { paths: ["app/checkout"] },
    });
    expect(focus.expiresAt).toBe("2026-12-06T12:30:00.000Z");
  });

  it("starts every event private and attributes agents to their holder", () => {
    const note = plan(koda, {
      clientId: "1",
      kind: "note",
      title: "Deployed pricing page",
    });
    expect(note.published).toBe(false);
    expect(note.holderId).toBe("ana");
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
    plan(actor, input, new Map([["s1", repo]]));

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
      new Map([["s1", shown]]),
    );
    const fold = (events: (typeof typed)[]) =>
      foldState({
        project: project(),
        sources: [shown],
        events,
        now,
      }).publicStage;
    const attachedOnly = fold([]);
    expect(fold([typed])).toBe(attachedOnly);
    const fromSource = plan(
      { kind: "source", sourceId: "s1", adapter: "github" },
      { clientId: "s", kind: "deploy", title: "v1 live", sourceId: "s1" },
      new Map([["s1", shown]]),
    );
    expect(fold([fromSource])).not.toBe(attachedOnly);
  });

  it("raises Building on a commit the repository wrote, never on the repository alone", () => {
    const shown = { ...repo, countsPublicly: true };
    const fold = (events: RecordEvent[]) =>
      foldState({
        project: project(),
        sources: [shown],
        events,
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
      new Map([["s1", shown]]),
    );
    expect(fold([read]).publicStage).toBe("building");
    // An agent can say it committed; only the repository's own read counts in public.
    const said = plan(
      koda,
      { clientId: "c", kind: "commit", title: "Add checkout", sourceId: "s1" },
      new Map([["s1", shown]]),
    );
    expect(fold([said]).publicStage).toBe("idea");
  });

  it("puts only real failures and a quiet project in front of people", () => {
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
      now,
    });
    expect(state.attention).toEqual([
      {
        why: "quiet",
        title: "Nothing has moved in two weeks",
        since: "2026-11-01T00:00:00.000Z",
      },
    ]);
    expect(state.failingChecks).toEqual([]);
    for (const gone of [
      "open",
      "openBySeverity",
      "next",
      "flow",
      "assigned",
      "boundaries",
    ]) {
      expect(state).not.toHaveProperty(gone);
    }
  });

  it("counts stored history of retired kinds as nothing", () => {
    const stored = (kind: RecordEvent["kind"]): RecordEvent => ({
      ...ev(ana, { clientId: kind, kind: "note", title: "Stored" }),
      kind,
      loopId: kind === "loop" ? "l1" : null,
    });
    const state = foldState({
      project: project({ createdAt: "2026-12-05T00:00:00.000Z" }),
      sources: [],
      events: (
        ["task", "question", "finding", "request", "next", "loop"] as const
      ).map(stored),
      now,
    });
    expect(state.activity.reduce((a, b) => a + b, 0)).toBe(0);
    expect(state.attention).toEqual([]);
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
    plan(actor, input, new Map([["s2", site]]));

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
      now,
    });
    expect(publicView({ project: project(), state, events: [] })).toBeNull();
    const shown = plan(ana, {
      clientId: "1",
      kind: "release",
      title: "v2",
    });
    const hidden = plan(ana, {
      clientId: "2",
      kind: "note",
      title: "Private thought",
    });
    // A finding stored before 12/12, published by mistake, still never shows.
    const finding = {
      ...plan(koda, { clientId: "3", kind: "note", title: "Bug" }),
      kind: "finding" as const,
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

describe("the brief", () => {
  const empty = { version: 1, lines: [], boundaries: {} } as const;
  let n = 0;
  const id = () => `l${(n += 1)}`;

  it("lets only a person write, and moves the version with every change", () => {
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
    expect(written.brief.boundaries).toEqual({});
    try {
      applyBriefOp(
        written.brief,
        { op: "write", section: "who", text: "Carers" },
        koda,
        now,
        id,
      );
      throw new Error("expected a refusal");
    } catch (error) {
      expect(error).toMatchObject({
        code: "forbidden",
        message: "Only a person writes the brief; record a note instead",
      });
    }
  });

  it("leaves stored proposals and boundaries as they were, and never edits a proposal", () => {
    const stored = {
      version: 3,
      boundaries: { money: "ask" as const },
      lines: [
        {
          id: "p1",
          section: "who" as const,
          text: "Adult children",
          by: koda,
          at: now.toISOString(),
          state: "proposed" as const,
          reason: "From 3 interviews",
        },
      ],
    };
    const written = applyBriefOp(
      stored,
      { op: "write", section: "who", text: "Carers" },
      ana,
      now,
      id,
    ).brief;
    expect(written.version).toBe(4);
    expect(written.boundaries).toEqual({ money: "ask" });
    expect(written.lines[0]).toEqual(stored.lines[0]);
    expectRule(
      () =>
        applyBriefOp(
          stored,
          { op: "write", section: "who", text: "Mine now", lineId: "p1" },
          ana,
          now,
          id,
        ),
      "not-found",
    );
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

  it("keeps one heading, says which are allowed, and lets the owner take it back", () => {
    const money = applyBriefOp(
      empty,
      { op: "write", section: "heading", text: "money" },
      ana,
      now,
      id,
    ).brief;
    const programs = applyBriefOp(
      money,
      { op: "write", section: "heading", text: "programs" },
      ana,
      now,
      id,
    ).brief;
    const headings = programs.lines.filter((l) => l.section === "heading");
    expect(headings.map((l) => l.text)).toEqual(["programs"]);
    expectRule(
      () =>
        applyBriefOp(
          programs,
          { op: "write", section: "heading", text: "customers" },
          ana,
          now,
          id,
        ),
      "invalid",
    );
    expect(
      applyBriefOp(
        programs,
        { op: "write", section: "heading", text: "", lineId: headings[0]!.id },
        ana,
        now,
        id,
      ).brief.lines,
    ).toEqual([]);
  });
});

describe("the next stage", () => {
  it("lists only the evidence Stage counts, never a line a person types", () => {
    const next = nextStageOf(project(), "building", [site])!;
    expect(next.to).toBe("live");
    expect(next.items).toEqual([
      { label: "A site linked", done: true },
      {
        label: "The site passes a real check, or a deploy is read",
        done: false,
      },
    ]);
    expect(nextStageOf(project(), "idea", [])!.items[0]).toEqual({
      label: "A repo linked",
      done: false,
    });
    expect(
      nextStageOf(project({ status: "paused" }), "building", []),
    ).toBeNull();
    expect(nextStageOf(project(), "paid", [])).toBeNull();
  });
});

describe("what a release counts toward", () => {
  it("is one definition: an audience's release is Used, a version or deploy is Live", () => {
    const release = { kind: "release" as const };
    for (const kind of ["channel", "events", "campaign", "store"] as const) {
      expect(releaseCounts(release, { kind })).toBe("used");
    }
    expect(releaseCounts(release, { kind: "package" })).toBe("live");
    expect(releaseCounts(release, { kind: "repo" })).toBe("live");
    expect(releaseCounts({ kind: "deploy" }, { kind: "channel" })).toBe("live");
    expect(releaseCounts({ kind: "commit" }, { kind: "repo" })).toBeNull();
  });
});

describe("trends", () => {
  it("keeps one line per day, today's rewritten, and stores open work as 0 for the release before", () => {
    const state = foldState({
      project: project(),
      sources: [],
      events: [plan(ana, { clientId: "n", kind: "note", title: "Did it" })],
      now,
    });
    const first = trendWith([], state, now);
    const again = trendWith(first, state, now);
    expect(again).toHaveLength(1);
    expect(again[0]).toEqual({
      day: "2026-12-06",
      stage: 0,
      pass: 0,
      checks: 0,
      activity: 1,
    });
    expect(storedTrendDay(again[0]!)).toMatchObject({
      open: 0,
      serious: 0,
      opened: 0,
      closed: 0,
    });
    const tomorrow = new Date(now.getTime() + 86_400_000);
    expect(trendWith(again, state, tomorrow).map((d) => d.day)).toEqual([
      "2026-12-06",
      "2026-12-07",
    ]);
  });
});
