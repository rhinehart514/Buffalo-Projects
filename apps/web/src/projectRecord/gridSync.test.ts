import type { Actor } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  fixtureGrid,
  gridDataJson,
  gridFindingsHtml,
  type FixtureGrid,
} from "../../tests/projectRecord/gridFixture";

import { closeLoop, planEvent, sourceKey } from "./core";
import {
  clip,
  countGridPlan,
  decodeEntities,
  gridDataSchema,
  gridPlanWrites,
  gridStatus,
  gridVerdict,
  parseGridFindings,
  planGridSync,
  type GridCell,
  type GridRecordState,
  type GridSyncPlan,
} from "./gridSync";

const now = new Date("2026-12-06T12:00:00.000Z");
const keyId = "gridsync1";
const agent: Actor = {
  kind: "agent",
  keyId,
  holderId: "ana",
  label: "Automation Grid",
};

type Record = Map<string, GridRecordState>;

function plan(
  grid: FixtureGrid,
  record: Record,
  rejected = 0,
  self: Actor = agent,
): GridSyncPlan {
  const parsed = parseGridFindings(gridFindingsHtml(grid));
  const siteHolders = new Map<string, string>();
  for (const state of record.values()) {
    for (const source of state.sources) {
      siteHolders.set(source.key, state.project.id);
    }
  }
  return planGridSync({
    data: gridDataSchema.parse(gridDataJson(grid)),
    findings: parsed.findings,
    rejectedFindings: parsed.rejected + rejected,
    record,
    siteHolders,
    self,
    now,
  });
}

/** Applies a plan with the record's own rules, the way the API would. */
let runs = 0;
function apply(result: GridSyncPlan, record: Record): void {
  // Each run lands a minute after the last, as real runs do.
  runs += 1;
  const at = new Date(now.getTime() + runs * 60_000);
  const taken = new Set(
    [...record.values()].flatMap((s) => s.sources.map((x) => x.key)),
  );
  for (const step of result.projects) {
    let state = record.get(step.slug);
    if (step.create) {
      state = {
        project: {
          id: `p${step.slug.replace(/[^A-Za-z0-9]/gu, "")}`,
          name: step.create.name,
          status: step.create.status,
          revision: 1,
        },
        sources: [],
        openLoops: [],
        events: [],
      };
      record.set(step.slug, state);
    }
    if (!state) {
      throw new Error("plan without project");
    }
    for (const source of step.attach) {
      const key = sourceKey(source.kind, source.ref);
      if (taken.has(key)) {
        throw new Error(`taken ${key}`);
      }
      taken.add(key);
      state.sources.push({ kind: source.kind, key });
    }
    if (step.statusBefore) {
      state.project.status = step.statusBefore;
    }
    for (const close of step.closeLoops) {
      const loop = state.openLoops.find((l) => l.id === close.loopId);
      if (!loop) {
        throw new Error("closing a loop that is not open");
      }
      closeLoop(loop, agent, at, close.outcome, []);
      state.openLoops = state.openLoops.filter((l) => l.id !== loop.id);
    }
    for (const event of step.events) {
      if (state.project.status === "archived") {
        throw new Error("archived");
      }
      const planned = planEvent({
        projectId: state.project.id,
        actor: agent,
        event,
        now: at,
        sources: new Map(),
        resolvable: null,
      });
      if (state.events.some((e) => e.id === planned.event.id)) {
        continue;
      }
      state.events.push(planned.event);
      if (planned.opens) {
        state.openLoops.push(planned.opens);
      }
    }
    if (step.archiveAfter) {
      state.project.status = "archived";
    }
  }
}

function writes(result: GridSyncPlan) {
  return gridPlanWrites(countGridPlan(result));
}

function projectPlan(result: GridSyncPlan, slug: string) {
  const found = result.projects.find((p) => p.slug === slug);
  if (!found) {
    throw new Error(slug);
  }
  return found;
}

describe("planGridSync", () => {
  it("creates one project per Grid project with everything it says, then reruns as a no-op", () => {
    const grid = fixtureGrid();
    const record: Record = new Map();
    const first = plan(grid, record);
    const counts = countGridPlan(first);
    expect(counts).toMatchObject({
      projects: 18,
      creates: 18,
      findings: 25,
      checks: 9,
      tasks: 17,
      stageNotes: 18,
      loopCloses: 0,
    });
    // Only a person changes status, so archiving one waits on a person.
    expect(counts.notices).toEqual({
      "finding-unknown-slug": 1,
      "site-taken": 1,
      "site-invalid": 1,
      "status-asked": 1,
    });
    // 18 tool sources plus 12 sites (4 without one, one invalid, one taken).
    expect(counts.sources).toBe(18 + 18 - 4 - 1 - 1);
    expect(projectPlan(first, "sample-17").archiveAfter).toBe(false);
    expect(projectPlan(first, "sample-17").create?.status).toBe("active");
    // A stable clientId: a retried or repeated create returns the first project.
    expect(projectPlan(first, "sample-17").create?.clientId).toBe(
      "grid-project-sample-17",
    );
    expect(
      projectPlan(first, "sample-17").events.filter(
        (e) => e.kind === "question",
      ),
    ).toHaveLength(1);
    expect(projectPlan(first, "sample-16").create?.status).toBe("paused");

    apply(first, record);
    const second = plan(grid, record);
    expect(writes(second)).toBe(0);
    // Asked once: the rerun is quiet.
    expect(countGridPlan(second).notices).toEqual({
      "finding-unknown-slug": 1,
      "site-taken": 1,
      "site-invalid": 1,
    });
    expect(record.get("sample-17")?.project.status).toBe("active");
  });

  it("closes the old next step as dropped and opens the new one, once", () => {
    const grid = fixtureGrid();
    const record: Record = new Map();
    apply(plan(grid, record), record);
    const before = record
      .get("sample-02")!
      .openLoops.find((l) => l.kind === "task")!;
    grid.projects[1]!.next_step = "A different synthetic next step";
    const change = plan(grid, record);
    expect(projectPlan(change, "sample-02")).toMatchObject({
      closeLoops: [
        { loopId: before.id, outcome: "dropped", why: "next-step-changed" },
      ],
      events: [
        expect.objectContaining({
          kind: "task",
          title: "A different synthetic next step",
        }),
      ],
    });
    expect(writes(change)).toBe(2);
    apply(change, record);
    expect(writes(plan(grid, record))).toBe(0);

    // Back to the first wording is a new step, not a resurrected one.
    grid.projects[1]!.next_step = "Synthetic next step 02";
    const back = plan(grid, record);
    expect(projectPlan(back, "sample-02").events).toHaveLength(1);
    apply(back, record);
    expect(writes(plan(grid, record))).toBe(0);
  });

  it("closes the next step as done when the stage moved, and asks a person before following it", () => {
    const grid = fixtureGrid();
    const record: Record = new Map();
    apply(plan(grid, record), record);
    grid.projects[1]!.stage = "paused";
    grid.projects[1]!.next_step = "Wait for the pilot";
    const moved = plan(grid, record);
    const step = projectPlan(moved, "sample-02");
    // As an agent the Grid never changes status: it asks, once.
    expect(step.statusBefore).toBeNull();
    expect(step.closeLoops[0]?.outcome).toBe("done");
    expect(step.events).toContainEqual(
      expect.objectContaining({ kind: "task", title: "Wait for the pilot" }),
    );
    expect(step.events).toContainEqual(
      expect.objectContaining({
        kind: "question",
        title: expect.stringMatching(
          /paused\? The Grid's stage is now paused\.$/u,
        ),
      }),
    );
    expect(moved.notices).toContainEqual({
      kind: "status-asked",
      slug: "sample-02",
      status: "paused",
    });
    apply(moved, record);
    expect(writes(plan(grid, record))).toBe(0);

    // Run by a person, the sync follows the stage once, and an owner's own
    // status stands until the Grid's stage changes again.
    const person: Actor = { kind: "person", id: "ana" };
    grid.projects[1]!.stage = "building";
    expect(
      projectPlan(plan(grid, record, 0, person), "sample-02").statusBefore,
    ).toBeNull();
    grid.projects[1]!.stage = "paused";
    record.get("sample-02")!.project.status = "active";
    expect(
      projectPlan(plan(grid, record, 0, person), "sample-02").statusBefore,
    ).toBe("paused");
  });

  it("closes a finding's loop when the Grid closes it: done, or dropped for wontfix", () => {
    const grid = fixtureGrid();
    const record: Record = new Map();
    apply(plan(grid, record), record);
    grid.findings.find((f) => f.fid === 101)!.status = "done";
    grid.findings.find((f) => f.fid === 102)!.status = "wontfix";
    const closing = plan(grid, record);
    expect(projectPlan(closing, "sample-01").closeLoops).toEqual([
      expect.objectContaining({ outcome: "done", why: "finding-closed" }),
      expect.objectContaining({ outcome: "dropped", why: "finding-closed" }),
    ]);
    expect(writes(closing)).toBe(2);
    apply(closing, record);
    expect(writes(plan(grid, record))).toBe(0);

    // Reopened upstream: reported, the record keeps its outcome.
    grid.findings.find((f) => f.fid === 101)!.status = "open";
    const reopened = plan(grid, record);
    expect(writes(reopened)).toBe(0);
    expect(reopened.notices).toContainEqual({
      kind: "finding-reopened",
      slug: "sample-01",
      fid: 101,
    });
  });

  it("closes a vanished finding only when the whole page was read", () => {
    const grid = fixtureGrid();
    const record: Record = new Map();
    apply(plan(grid, record), record);
    grid.findings = grid.findings.filter((f) => f.fid !== 103);
    expect(projectPlan(plan(grid, record), "sample-02").closeLoops).toEqual([
      expect.objectContaining({ outcome: "done", why: "finding-gone" }),
    ]);
    const unsure = plan(grid, record, 1);
    expect(projectPlan(unsure, "sample-02").closeLoops).toEqual([]);
    expect(unsure.notices).toContainEqual(
      expect.objectContaining({ kind: "findings-unreliable", rejected: 1 }),
    );
  });

  it("reports findings for a slug the Grid does not list instead of dropping them", () => {
    const result = plan(fixtureGrid(), new Map());
    expect(result.notices).toContainEqual({
      kind: "finding-unknown-slug",
      slug: "no-such-project",
      fid: 192,
    });
    expect(
      result.projects.flatMap((p) => p.events).map((e) => e.clientId),
    ).not.toContain("grid-finding-192");
  });

  it("writes findings with bounded text, their severity as data, and stable clientIds", () => {
    const result = plan(fixtureGrid(), new Map());
    const events = result.projects.flatMap((p) => p.events);
    const long = events.find((e) => e.clientId === "grid-finding-190")!;
    expect(long.body?.length).toBeLessThanOrEqual(4000);
    expect(long.body?.endsWith("…")).toBe(true);
    const findings = events.filter((e) => e.kind === "finding");
    const high = findings.find((e) => e.clientId === "grid-finding-102");
    expect(high?.title).toBe('Synthetic finding 102 & "quoted" <tag>');
    expect(high?.data).toEqual({ severity: "high" });
    expect(findings.map((e) => e.title)).toContain(
      'Synthetic finding 101 & "quoted" <tag>',
    );
    expect(events.find((e) => e.clientId === "grid-finding-101")?.body).toBe(
      "Line one for 101.\nLine two with a > sign & an apostrophe's.",
    );
  });

  it("records founder analyses as checks: smoke is real, the panels are simulated", () => {
    const events = plan(fixtureGrid(), new Map()).projects.flatMap(
      (p) => p.events,
    );
    const check = (slug: string, name: string) =>
      events.find(
        (e) =>
          e.kind === "check" &&
          e.clientId.startsWith(`grid-check-${slug}-${name}-`),
      )?.data;
    expect(check("sample-01", "board")).toEqual({
      name: "board",
      result: "pass",
      simulated: true,
    });
    expect(check("sample-01", "smoke")).toEqual({
      name: "smoke",
      result: "pass",
      simulated: false,
    });
    expect(check("sample-02", "smoke")).toMatchObject({ result: "fail" });
    expect(check("sample-02", "board")).toMatchObject({ result: "fail" });
    expect(check("sample-03", "board")).toMatchObject({ result: "warn" });
    expect(check("sample-04", "seo")).toMatchObject({
      result: "fail",
      simulated: false,
    });
    expect(check("sample-05", "consumer")).toBeUndefined();
    expect(check("sample-06", "swarm")).toBeUndefined();
  });

  it("re-records a check only when its cell changes", () => {
    const grid = fixtureGrid();
    const record: Record = new Map();
    apply(plan(grid, record), record);
    grid.cells[0]!.result = "FUND IF 2-1";
    grid.cells[0]!.updated_at = "2026-12-01T00:00:00.000Z";
    const next = plan(grid, record);
    expect(countGridPlan(next)).toMatchObject({ events: 1, checks: 1 });
  });

  it("skips a cell dated in the future rather than writing it twice", () => {
    const grid = fixtureGrid();
    grid.cells[0]!.updated_at = "2027-01-01T00:00:00.000Z";
    expect(plan(grid, new Map()).notices).toContainEqual({
      kind: "check-future",
      slug: "sample-01",
      analysis: "board",
    });
  });

  it("leaves an archived project's events alone and says so", () => {
    const grid = fixtureGrid();
    const record: Record = new Map();
    apply(plan(grid, record), record);
    // The owner answered the Grid's question and archived it.
    const seventeen = record.get("sample-17")!;
    record.set("sample-17", {
      ...seventeen,
      project: { ...seventeen.project, status: "archived" },
    });
    grid.findings.push({
      fid: 400,
      severity: "low",
      status: "open",
      slug: "sample-17",
      title: "New finding on an archived project",
      detail: "",
    });
    const result = plan(grid, record);
    expect(projectPlan(result, "sample-17").events).toEqual([]);
    expect(result.notices).toContainEqual({
      kind: "archived-skipped",
      slug: "sample-17",
      events: 1,
    });
  });
});

describe("gridStatus", () => {
  it("maps paused and historical, and everything else to active", () => {
    expect(
      [
        "concept",
        "building",
        "live",
        "price-live",
        "infra",
        "paused",
        "historical",
      ].map(gridStatus),
    ).toEqual([
      "active",
      "active",
      "active",
      "active",
      "active",
      "paused",
      "archived",
    ]);
  });
});

describe("gridVerdict", () => {
  const verdict = (analysis: string, result: string, status = "done") =>
    gridVerdict({
      slug: "s",
      analysis,
      status,
      result,
      note: "",
      updated_at: now.toISOString(),
    } satisfies GridCell);
  it("passes or fails only on unambiguous words", () => {
    expect(verdict("board", "FUND WITH CONDITIONS 3-0")).toBe("warn");
    expect(verdict("board", "fund w/ conditions 2-1")).toBe("warn");
    expect(verdict("board", "2 FUND IF / 1 PASS")).toBe("warn");
    expect(verdict("board", "FUND 3-0")).toBe("pass");
    expect(verdict("board", "PASS 3-0 avg 2.7")).toBe("fail");
    expect(verdict("seo", "90")).toBe("pass");
    expect(verdict("seo", "65")).toBe("warn");
    expect(verdict("seo", "18")).toBe("fail");
    expect(verdict("seo", "about 80")).toBe("warn");
    expect(verdict("smoke", "✓")).toBe("pass");
    expect(verdict("smoke", "mostly ok")).toBe("warn");
    expect(verdict("cfo", "84% contribution")).toBe("warn");
    expect(verdict("pricing", "anything", "fail")).toBe("fail");
  });
});

describe("parseGridFindings", () => {
  it("reads every field and decodes entities", () => {
    const { findings, rejected } = parseGridFindings(
      gridFindingsHtml(fixtureGrid()),
    );
    expect(rejected).toBe(0);
    expect(findings).toHaveLength(27);
    expect(findings[0]).toEqual({
      fid: 101,
      severity: "medium",
      status: "open",
      slug: "sample-01",
      title: 'Synthetic finding 101 & "quoted" <tag>',
      detail: "Line one for 101.\nLine two with a > sign & an apostrophe's.",
    });
  });

  it("counts a block it cannot read instead of guessing", () => {
    const html = `<div class="fnd"><span class="fid">#7</span><span class="sev sev-weird">?</span></div>
<div class="fnd"><span class="fid">#8</span><span class="sev sev-low">low</span><span class="fst fst-open">open</span><span class="ttl">No project link</span><div class="det"></div></div>`;
    const { findings, rejected } = parseGridFindings(html);
    expect(rejected).toBe(1);
    expect(findings).toEqual([
      expect.objectContaining({ fid: 8, slug: null, title: "No project link" }),
    ]);
  });

  it("decodes numeric and named entities and leaves unknown ones", () => {
    expect(decodeEntities("&#39;a&#x27; &amp;amp; &bogus; &#0;")).toBe(
      "'a' &amp; &bogus; &#0;",
    );
  });
});

describe("gridDataSchema", () => {
  it("rejects a payload that is not the Grid's shape", () => {
    expect(gridDataSchema.safeParse({ projects: "x" }).success).toBe(false);
    const grid = gridDataJson(fixtureGrid());
    grid.projects[0]!.slug = "../../etc";
    expect(gridDataSchema.safeParse(grid).success).toBe(false);
  });
});

describe("clip", () => {
  it("keeps short text and marks a cut", () => {
    expect(clip("short", 10)).toBe("short");
    expect(clip("one two three four five", 12)).toBe("one two…");
  });
});
