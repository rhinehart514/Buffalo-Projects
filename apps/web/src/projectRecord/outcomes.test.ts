import type {
  Actor,
  EventInput,
  RecordEvent,
  RecordOutcome,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { closeLoop, planEvent, type TrendDay } from "./core";
import { outcomeOf, poolOf, shipsFrom, sizeOf } from "./outcomes";

const koda: Actor = {
  kind: "agent",
  keyId: "koda01",
  holderId: "ana",
  label: "koda",
};
const ana: Actor = { kind: "person", id: "ana" };
const now = new Date("2026-12-20T12:00:00.000Z");
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY).toISOString();

function event(actor: Actor, input: EventInput): RecordEvent {
  return planEvent({
    projectId: "p1",
    actor,
    event: input,
    now,
    sources: new Map(),
    resolvable: null,
  }).event;
}
const measure = (id: string, name: string, value: number, at: string) =>
  event(koda, {
    clientId: id,
    kind: "measure",
    title: name,
    at,
    data: { name, value, unit: "" },
  });
const check = (
  id: string,
  name: string,
  result: "pass" | "warn" | "fail",
  at: string,
) =>
  event(koda, {
    clientId: id,
    kind: "check",
    title: `${name} ${result}`,
    at,
    data: { name, result },
  });
const project = {
  id: "p1",
  name: "MedicationDiary",
  memberIds: ["ana"],
  groups: ["Hardware"],
  shareOutcomes: false,
};
const day = (n: number, serious: number): TrendDay => ({
  day: daysAgo(n).slice(0, 10),
  stage: 3,
  open: 10,
  serious,
  opened: 0,
  closed: 0,
  pass: 0,
  checks: 0,
  activity: 0,
});

describe("ships", () => {
  it("are deploys, releases, and tasks closed done with a check, oldest first", () => {
    const deploy = event(koda, {
      clientId: "d",
      kind: "deploy",
      title: "Docroot fix live",
      at: daysAgo(10),
    });
    const proof = check("c", "smoke", "pass", daysAgo(4));
    const task = planEvent({
      projectId: "p1",
      actor: ana,
      event: { clientId: "t", kind: "task", title: "Fix headers" },
      now,
      sources: new Map(),
      resolvable: null,
    }).opens!;
    const done = closeLoop(task, koda, new Date(daysAgo(3)), "done", [
      proof.id,
    ]);
    const noProof = closeLoop(
      { ...task, id: "other" },
      koda,
      new Date(daysAgo(2)),
      "done",
      [],
    );
    expect(
      shipsFrom([deploy, proof], [done, noProof]).map((s) => [
        s.kind,
        s.title,
        s.by,
      ]),
    ).toEqual([
      ["deploy", "Docroot fix live", "koda"],
      ["task", "Fix headers", "koda"],
    ]);
  });
});

describe("what moved after a ship", () => {
  const ship = {
    eventId: "e1",
    kind: "deploy" as const,
    title: "New onboarding",
    at: daysAgo(10),
    by: "koda",
  };

  it("reads each measure's last value a week before and a week after, and the change", () => {
    const events = [
      measure("m1", "users", 3, daysAgo(16)),
      measure("m2", "users", 4, daysAgo(12)),
      measure("m3", "users", 9, daysAgo(5)),
      // Outside the week after: not counted.
      measure("m4", "users", 40, daysAgo(1)),
      measure("m5", "visits", 120, daysAgo(11)),
    ];
    const outcome = outcomeOf({
      project,
      stage: "live",
      ship,
      events,
      trend: [day(11, 3), day(3, 1)],
      now,
    });
    expect(outcome.measures).toEqual([
      {
        name: "users",
        unit: "",
        before: { value: 4, at: daysAgo(12) },
        after: { value: 9, at: daysAgo(5) },
        delta: 5,
      },
      {
        name: "visits",
        unit: "",
        before: { value: 120, at: daysAgo(11) },
        after: null,
        delta: null,
      },
    ]);
    expect(outcome.serious).toEqual({ before: 3, after: 1 });
    expect(outcome).toMatchObject({
      id: "p1_e1",
      settled: true,
      stage: "live",
      shared: false,
      windowDays: 7,
    });
    expect(outcome.size).toBeGreaterThan(1);
  });

  it("names only checks whose result changed, and says a ship inside its week isn't settled", () => {
    const recent = { ...ship, at: daysAgo(2) };
    const outcome = outcomeOf({
      project,
      stage: "live",
      ship: recent,
      events: [
        check("a", "smoke", "fail", daysAgo(30)),
        check("b", "smoke", "pass", daysAgo(1)),
        check("c", "seo", "pass", daysAgo(5)),
        check("d", "seo", "pass", daysAgo(1)),
      ],
      trend: [],
      now,
    });
    expect(outcome.checks).toEqual([
      { name: "smoke", before: "fail", after: "pass" },
    ]);
    expect(outcome.settled).toBe(false);
    expect(outcome.serious).toEqual({ before: null, after: null });
  });

  it("sizes a move by its largest relative change, better checks and less serious work", () => {
    expect(
      sizeOf({
        measures: [],
        checks: [],
        serious: { before: null, after: null },
      }),
    ).toBe(0);
    expect(
      sizeOf({
        measures: [
          {
            name: "users",
            unit: "",
            before: { value: 10, at: daysAgo(9) },
            after: { value: 15, at: daysAgo(2) },
            delta: 5,
          },
        ],
        checks: [{ name: "smoke", before: "fail", after: "pass" }],
        serious: { before: 4, after: 2 },
      }),
    ).toBe(0.5 + 0.25 + 0.25);
  });
});

describe("the shared pool", () => {
  const settled = (
    projectId: string,
    shipId: string,
    before: number,
    after: number,
    extra: Partial<RecordOutcome> = {},
  ): RecordOutcome => ({
    id: `${projectId}_${shipId}`,
    projectId,
    projectName: `Secret ${projectId}`,
    memberIds: ["ana"],
    stage: "live",
    groups: [],
    shared: true,
    ship: {
      eventId: shipId,
      kind: "deploy",
      title: "Private title",
      at: daysAgo(20),
      by: "koda",
    },
    windowDays: 7,
    settled: true,
    measures: [
      {
        name: "Paying customers",
        unit: "",
        before: { value: before, at: daysAgo(22) },
        after: { value: after, at: daysAgo(15) },
        delta: after - before,
      },
      {
        name: "kiln temperature",
        unit: "C",
        before: { value: 900, at: daysAgo(22) },
        after: { value: 950, at: daysAgo(15) },
        delta: 50,
      },
    ],
    checks: [],
    serious: { before: null, after: null },
    size: 1,
    computedAt: now.toISOString(),
    ...extra,
  });

  it("pools by stage, ship kind and kind of number, with no name, title, date or raw value", () => {
    const lines = poolOf([
      settled("p1", "a", 10, 12),
      settled("p2", "b", 20, 30),
      settled("p2", "c", 10, 9),
    ]);
    expect(lines).toEqual([
      {
        stage: "live",
        shipKind: "deploy",
        category: "users",
        ships: 3,
        rose: 2,
        medianChange: 20,
      },
    ]);
    const text = JSON.stringify(lines);
    for (const secret of ["Secret", "Private", "p1", "p2", "kiln", "2026"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("shows nothing until three ships from more than one project share a line", () => {
    expect(
      poolOf([settled("p1", "a", 10, 12), settled("p2", "b", 20, 30)]),
    ).toEqual([]);
    expect(
      poolOf([
        settled("p1", "a", 10, 12),
        settled("p1", "b", 20, 30),
        settled("p1", "c", 10, 11),
      ]),
    ).toEqual([]);
    expect(
      poolOf([
        settled("p1", "a", 10, 12),
        settled("p2", "b", 20, 30),
        settled("p3", "c", 10, 11, { shared: false }),
      ]),
    ).toEqual([]);
    expect(
      poolOf([
        settled("p1", "a", 10, 12),
        settled("p2", "b", 20, 30),
        settled("p3", "c", 10, 11, { settled: false }),
      ]),
    ).toEqual([]);
  });
});
