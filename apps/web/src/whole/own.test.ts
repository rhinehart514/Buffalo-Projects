import { describe, expect, it } from "vitest";

import type { BuffaloRows } from "@/intent/rows";
import { prepare } from "./model/data";
import { empty, type State, type Thing } from "./model/engine";
import { isBuild, kept, mergeStates, seenBy, withProjects } from "./own";
import type { OwnProject } from "./savedContract";

const DAY = "2026-12-18";
const NOTHING_OPEN: BuffaloRows = {
  jobs: [],
  events: [],
  funding: [],
  places: [],
  marks: {},
  employers: { of: 0, bad: [] },
  read: DAY,
  today: DAY,
};
const d = prepare(NOTHING_OPEN);

const thing = (id: string, said: string, more: Partial<Thing> = {}): Thing => ({
  id,
  said,
  name: said,
  icon: "Jar",
  track: "make",
  have: [],
  made: DAY,
  ...more,
});
const state = (more: Partial<State> = {}): State => ({ ...empty(), ...more });
const project = (id: string, more: Partial<OwnProject> = {}): OwnProject => ({
  id,
  name: id,
  line: "",
  active: true,
  revision: 1,
  repo: null,
  seen: [],
  ...more,
});
const names = (s: State) => s.things.map((x) => x.name);

describe("their projects and the list are one list", () => {
  it("joins a project, under its own name, as something they're building", () => {
    const next = withProjects(
      kept(null),
      [project("p1", { name: "JobFinder", line: "Finds welding jobs" })],
      d,
      DAY,
    );
    expect(next.things).toHaveLength(1);
    expect(next.things[0]).toMatchObject({ name: "JobFinder", project: "p1" });
    expect(next.things.every(isBuild)).toBe(true);
    expect(next.on).toBe("t1");
  });

  it("takes a new name from elsewhere, and leaves with a deleted project", () => {
    const s = state({
      things: [
        thing("t1", "soap", { project: "p1" }),
        thing("t2", "a map", { project: "gone" }),
        thing("t3", "a job", { track: "work" }),
      ],
      on: "t2",
    });
    const next = withProjects(s, [project("p1", { name: "Suds" })], d, DAY);
    expect(names(next)).toEqual(["Suds", "a job"]);
    expect(next.on).toBe("t1");
  });

  it("keeps one they took off or put away out, and never doubles one by name", () => {
    const s = state({ things: [thing("t1", "Soap")], hid: ["hidden"] });
    const next = withProjects(
      s,
      [
        project("hidden"),
        project("away", { active: false }),
        project("p1", { name: "soap" }),
      ],
      d,
      DAY,
    );
    expect(next.things.map((x) => [x.id, x.project])).toEqual([["t1", "p1"]]);
  });

  it("never gives a new thing the number of one they took off", () => {
    const s = state({
      log: [{ t: "t4", at: DAY, what: "Started here" }],
      out: {
        "t7/job:a": { st: "sent", at: DAY, title: "A", org: "B", kind: "job" },
      },
    });
    expect(withProjects(s, [project("p1")], d, DAY).things[0]?.id).toBe("t8");
  });

  it("stops at the most a list holds, so the rest can still be saved", () => {
    const many = Array.from({ length: 130 }, (_, i) => project(`p${i}`));
    expect(withProjects(kept(null), many, d, DAY).things).toHaveLength(100);
  });

  it("reads what a project's tools saw by the thing it is", () => {
    const seen = [
      {
        id: "e1",
        at: DAY,
        kind: "push" as const,
        what: "Pushed",
        raw: "Pushed",
        url: "https://example.org/1",
      },
    ];
    const s = state({
      things: [thing("t1", "soap", { project: "p1" }), thing("t2", "a map")],
    });
    expect(seenBy(s, [project("p1", { seen })])).toEqual({ t1: seen, t2: [] });
  });

  it("knows a project that has a repository", () => {
    const next = withProjects(
      kept(null),
      [
        project("p1", {
          name: "Kiln",
          line: "An open source library that schedules kilns",
          repo: "https://github.com/example/kiln",
        }),
      ],
      d,
      DAY,
    );
    expect(next.things[0]?.have).toContain("repo");
  });
});

describe("two windows changed one list", () => {
  const base = state({
    things: [thing("t1", "soap")],
    on: "t1",
    me: { "=years": "2" },
    log: [{ t: "t1", at: DAY, what: "Started here" }],
  });

  it("keeps what each added, under numbers that don't clash", () => {
    const mine = state({
      ...base,
      things: [...base.things, thing("t2", "hot sauce", { have: ["tax"] })],
      on: "t2",
      log: [...base.log, { t: "t2", at: DAY, what: "Typed here" }],
      me: { ...base.me, "=t2:years": "4" },
      out: {
        "t2/place:a": {
          st: "sent",
          at: DAY,
          title: "A",
          org: "B",
          kind: "place",
        },
      },
      past: ["t2/job:b"],
      want: { t2: [] },
      stuck: { t2: "labels" },
      links: [
        { id: "k", t: "t2", to: "Ana", show: [], until: DAY, stuck: false },
      ],
    });
    const theirs = state({
      ...base,
      things: [...base.things, thing("t2", "a map of murals")],
      log: [...base.log, { t: "t2", at: DAY, what: "Typed there" }],
    });
    const next = mergeStates(base, mine, theirs);
    expect(next.things.map((x) => [x.id, x.said])).toEqual([
      ["t1", "soap"],
      ["t2", "a map of murals"],
      ["t3", "hot sauce"],
    ]);
    expect(next.on).toBe("t3");
    expect(next.log.map((x) => [x.t, x.what])).toEqual([
      ["t1", "Started here"],
      ["t2", "Typed there"],
      ["t3", "Typed here"],
    ]);
    expect(Object.keys(next.out)).toEqual(["t3/place:a"]);
    expect(next.me).toEqual({ "=years": "2", "=t3:years": "4" });
    expect(next.past).toEqual(["t3/job:b"]);
    expect(next.want).toEqual({ t3: [] });
    expect(next.stuck).toEqual({ t3: "labels" });
    expect(next.links?.map((x) => x.t)).toEqual(["t3"]);
  });

  it("makes one of the same thing typed in both", () => {
    const mine = state({
      ...base,
      things: [...base.things, thing("t2", "hot sauce", { have: ["tax"] })],
    });
    const theirs = state({
      ...base,
      things: [
        ...base.things,
        thing("t2", "a map"),
        thing("t3", "hot sauce", { project: "p9", have: ["food"] }),
      ],
    });
    const next = mergeStates(base, mine, theirs);
    expect(next.things.map((x) => x.id)).toEqual(["t1", "t2", "t3"]);
    expect(next.things[2]).toMatchObject({
      project: "p9",
      have: ["food", "tax"],
    });
  });

  it("lets the newer save win where both changed the same thing", () => {
    const mine = state({
      ...base,
      things: [thing("t1", "soap", { name: "Mine", have: ["tax"] })],
      me: { "=years": "3" },
      saw: "2026-12-17",
    });
    const theirs = state({
      ...base,
      things: [thing("t1", "soap", { name: "Theirs", project: "p1" })],
      me: { "=years": "9" },
    });
    const next = mergeStates(base, mine, theirs);
    expect(next.things).toEqual([
      expect.objectContaining({ name: "Theirs", project: "p1", have: ["tax"] }),
    ]);
    expect(next.me).toEqual({ "=years": "9" });
    expect(next.saw).toBe("2026-12-17");
  });

  it("keeps a removal from either side", () => {
    const two = state({
      ...base,
      things: [thing("t1", "a"), thing("t2", "b")],
    });
    const next = mergeStates(
      two,
      state({ ...two, things: [thing("t2", "b")], hid: ["p1"], me: {} }),
      state({ ...two, things: [thing("t1", "a")], hid: ["p2"] }),
    );
    expect(next.things).toEqual([]);
    expect(next.on).toBe("");
    expect(next.hid).toEqual(["p2", "p1"]);
    expect(next.me).toEqual({});
  });

  it("changes nothing when the save had landed and only its answer was lost", () => {
    const mine = state({
      ...base,
      things: [...base.things, thing("t2", "hot sauce")],
      on: "t2",
      log: [...base.log, { t: "t2", at: DAY, what: "Started here" }],
    });
    expect(mergeStates(base, mine, mine)).toMatchObject(mine);
  });
});
