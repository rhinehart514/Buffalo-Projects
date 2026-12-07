import {
  fanoutInputSchema,
  fanoutPrompt,
  fanoutSummary,
  measureCategory,
  type Actor,
  type RecordEvent,
  type RecordLoop,
  type RecordRun,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { claimLoop, closeLoop, planEvent } from "./core";
import { checkFor, fanoutRows } from "./fanout";

const koda: Actor = {
  kind: "agent",
  keyId: "koda01",
  holderId: "ana",
  label: "koda",
};
const now = new Date("2026-12-20T12:00:00.000Z");
const later = new Date("2026-12-20T13:00:00.000Z");

function taskFor(projectId: string, runId: string): RecordLoop {
  return planEvent({
    projectId,
    actor: koda,
    event: {
      clientId: `run-${runId}`,
      kind: "task",
      title: "Run seo-audit",
      data: {
        run: { id: runId, skill: "seo-audit" },
        assignee: { holderId: "ana", label: "koda" },
      },
    },
    now,
    sources: new Map(),
    resolvable: null,
  }).opens!;
}
function checkOn(
  projectId: string,
  id: string,
  result: "pass" | "warn" | "fail",
  title: string,
  at = later,
  name = "seo-audit",
): RecordEvent {
  return planEvent({
    projectId,
    actor: koda,
    event: {
      clientId: id,
      kind: "check",
      title,
      at: at.toISOString(),
      data: { name, result },
    },
    now: new Date("2026-12-21T00:00:00.000Z"),
    sources: new Map(),
    resolvable: null,
  }).event;
}

describe("a fan-out read back as one table", () => {
  const one = taskFor("p1", "r1");
  const two = taskFor("p2", "r1");
  const three = taskFor("p3", "r1");
  const run: RecordRun = {
    id: "r1",
    skill: "seo-audit",
    runner: { holderId: "ana", label: "koda" },
    target: { all: true },
    requestedBy: { kind: "person", id: "ana" },
    memberIds: ["ana"],
    items: {
      p1: { loopId: one.id },
      p2: { loopId: two.id },
      p3: { loopId: three.id },
      p4: { skipped: "The runner's person isn't on it" },
      p5: { loopId: "gone" },
    },
    createdAt: now.toISOString(),
    every: null,
    nextAt: null,
    scheduleId: null,
  };
  const passing = checkOn("p1", "c1", "pass", "Titles and meta present");
  const failing = checkOn("p2", "c2", "fail", "No sitemap");

  it("puts failures first, carries each runner's line, and says where the rest stand", () => {
    const rows = fanoutRows({
      run,
      projects: new Map(
        ["p1", "p2", "p3", "p4", "p5"].map((id) => [
          id,
          { id, name: `Project ${id}` },
        ]),
      ),
      loops: new Map([
        [one.id, closeLoop(one, koda, later, "done", [passing.id])],
        [two.id, closeLoop(two, koda, later, "done", [])],
        [three.id, claimLoop(three, koda, now, 120)],
      ]),
      checks: new Map([
        ["p1", [passing]],
        ["p2", [failing]],
      ]),
      now: later,
    });
    expect(
      rows.map((r) => [r.projectName, r.status, r.result, r.line]),
    ).toEqual([
      ["Project p2", "done", "fail", "No sitemap"],
      ["Project p1", "done", "pass", "Titles and meta present"],
      ["Project p3", "running", null, null],
      ["Project p4", "skipped", null, "The runner's person isn't on it"],
      ["Project p5", "skipped", null, null],
    ]);
    expect(rows[0]?.by).toBe("koda");
    expect(fanoutSummary(rows)).toBe(
      "5 projects: 1 pass, 1 failing, 1 waiting, 2 skipped. Failing: Project p2 (No sitemap).",
    );
  });

  it("only reads a check recorded for this run: its evidence, or the newest since it went out", () => {
    const old = checkOn(
      "p1",
      "old",
      "fail",
      "Old audit",
      new Date("2026-12-01T00:00:00.000Z"),
    );
    expect(checkFor(run, one, [old])).toBeNull();
    const other = checkOn("p1", "x", "pass", "Smoke ok", later, "smoke");
    expect(checkFor(run, one, [other])).toBeNull();
    const newer = checkOn(
      "p1",
      "n",
      "warn",
      "Two titles long",
      new Date("2026-12-20T14:00:00.000Z"),
    );
    expect(checkFor(run, one, [passing, newer])?.id).toBe(newer.id);
    const closed = closeLoop(one, koda, later, "done", [passing.id]);
    expect(checkFor(run, closed, [passing, newer])?.id).toBe(passing.id);
  });

  it("asks the caller's model to restate the table, nothing more", () => {
    const prompt = fanoutPrompt("Is checkout working?", [
      {
        projectId: "p1",
        projectName: "WispyAlert",
        status: "done",
        result: "fail",
        line: "500 on submit",
        by: "koda",
        at: later.toISOString(),
      },
    ]);
    expect(prompt).toContain(
      'Results of "Is checkout working?" across 1 project:',
    );
    expect(prompt).toContain("- WispyAlert: fail — 500 on submit");
    expect(prompt).toContain("don't guess causes");
  });
});

describe("fan-out input", () => {
  it("takes a skill or a question, never both or neither", () => {
    const target = { all: true };
    expect(fanoutInputSchema.safeParse({ skill: "seo", target }).success).toBe(
      true,
    );
    expect(
      fanoutInputSchema.safeParse({ question: "Is it up?", target }).success,
    ).toBe(true);
    expect(
      fanoutInputSchema.safeParse({ skill: "seo", question: "x", target })
        .success,
    ).toBe(false);
    expect(fanoutInputSchema.safeParse({ target }).success).toBe(false);
  });
});

describe("measure categories", () => {
  it("keep only the kind of number, and nothing for the rest", () => {
    expect(measureCategory("Paying customers")).toBe("users");
    expect(measureCategory("Waitlist signups")).toBe("signups");
    expect(measureCategory("MRR")).toBe("revenue");
    expect(measureCategory("Site visits")).toBe("traffic");
    expect(measureCategory("Kiln temperature")).toBeNull();
  });
});
