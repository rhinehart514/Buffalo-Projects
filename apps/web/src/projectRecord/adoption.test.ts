import { describe, expect, it } from "vitest";

import {
  adoptionReport,
  isEvidence,
  type AdoptionEvent,
  type AdoptionShare,
} from "./adoption";

const NOW = new Date("2026-12-09T12:00:00.000Z");
const DAY = 86_400_000;
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * DAY).toISOString();

const fromSource = (
  projectId: string,
  days: number,
  kind: AdoptionEvent["kind"] = "commit",
): AdoptionEvent => ({
  projectId,
  kind,
  recordedAt: daysAgo(days),
  actor: { kind: "source", sourceId: "src1", adapter: "github" },
  sourceId: "src1",
});
const nightly = (projectId: string, days: number): AdoptionEvent => ({
  projectId,
  kind: "check",
  recordedAt: daysAgo(days),
  actor: { kind: "system", job: "watch" },
  sourceId: "site1",
});
const byAgent = (projectId: string, days: number): AdoptionEvent => ({
  projectId,
  kind: "commit",
  recordedAt: daysAgo(days),
  actor: { kind: "agent", keyId: "k1", holderId: "alice", label: "Claude" },
  sourceId: "src1",
});

const owners = new Map<string, readonly string[]>([
  ["p-alice", ["alice"]],
  ["p-bob", ["bob"]],
  ["p-team", ["alice", "carol"]],
  ["p-admin", ["admin"]],
]);
const admins = new Set(["admin"]);

function report(events: AdoptionEvent[], shares: AdoptionShare[] = []) {
  return adoptionReport({ events, owners, admins, shares, now: NOW });
}

describe("isEvidence", () => {
  it("counts what a connected source's own adapter wrote", () => {
    expect(isEvidence(fromSource("p", 1, "commit"))).toBe(true);
    expect(isEvidence(fromSource("p", 1, "release"))).toBe(true);
    expect(isEvidence(fromSource("p", 1, "deploy"))).toBe(true);
  });

  it("counts a source's own write that left sourceId empty", () => {
    expect(isEvidence({ ...fromSource("p", 1), sourceId: null })).toBe(true);
  });

  it("counts the nightly watch's site check", () => {
    expect(isEvidence(nightly("p", 1))).toBe(true);
  });

  it("never counts a person, an agent, grid sync or another system job", () => {
    expect(isEvidence(byAgent("p", 1))).toBe(false);
    expect(
      isEvidence({
        ...fromSource("p", 1, "note"),
        actor: { kind: "person", id: "alice" },
      }),
    ).toBe(false);
    expect(
      isEvidence({
        ...nightly("p", 1),
        actor: { kind: "system", job: "grid-sync" },
      }),
    ).toBe(false);
    expect(
      isEvidence({
        ...nightly("p", 1),
        kind: "task",
      }),
    ).toBe(false);
  });

  it("does not count a source event naming a different source, or the record's own bookkeeping", () => {
    expect(isEvidence({ ...fromSource("p", 1), sourceId: "other" })).toBe(
      false,
    );
    expect(isEvidence(fromSource("p", 1, "source"))).toBe(false);
  });
});

describe("adoptionReport", () => {
  it("counts each non-admin owner once per week, oldest week first", () => {
    const result = report([
      fromSource("p-alice", 1),
      fromSource("p-alice", 2),
      fromSource("p-team", 3),
      fromSource("p-admin", 1),
      fromSource("p-bob", 9),
      byAgent("p-bob", 1),
      fromSource("p-unknown", 1),
    ]);
    expect(result.weeks).toHaveLength(8);
    const [previous, current] = result.weeks.slice(-2);
    expect(current!.evidenceBuilders).toBe(2);
    expect(previous!.evidenceBuilders).toBe(1);
    expect(current!.end).toBe(NOW.toISOString());
    expect(current!.start).toBe(daysAgo(7));
  });

  it("separates builders kept current only by the nightly check", () => {
    const current = report([
      nightly("p-alice", 1),
      nightly("p-bob", 1),
      fromSource("p-bob", 2),
    ]).weeks.at(-1)!;
    expect(current.evidenceBuilders).toBe(2);
    expect(current.evidenceBuildersBeyondNightly).toBe(1);
  });

  it("treats the nightly record-read's site checks as the nightly check too", () => {
    // read/write.ts readSiteInto writes as the site adapter, not as a job.
    const siteRead: AdoptionEvent = {
      projectId: "p-alice",
      kind: "check",
      recordedAt: daysAgo(1),
      actor: { kind: "source", sourceId: "site1", adapter: "site" },
      sourceId: "site1",
    };
    const current = report([siteRead]).weeks.at(-1)!;
    expect(current.evidenceBuilders).toBe(1);
    expect(current.evidenceBuildersBeyondNightly).toBe(0);
  });

  it("ignores events outside the window and in the future", () => {
    const result = report([
      fromSource("p-alice", 60),
      fromSource("p-alice", -1),
    ]);
    expect(result.weeks.every((week) => week.evidenceBuilders === 0)).toBe(
      true,
    );
  });

  it("counts four straight weeks only for builders with evidence in every one of the last four", () => {
    const result = report([
      // alice: every week
      fromSource("p-alice", 1),
      fromSource("p-alice", 8),
      fromSource("p-alice", 15),
      fromSource("p-alice", 22),
      // bob: misses week three
      fromSource("p-bob", 1),
      fromSource("p-bob", 8),
      fromSource("p-bob", 22),
      // the admin: every week, never counted
      fromSource("p-admin", 1),
      fromSource("p-admin", 8),
      fromSource("p-admin", 15),
      fromSource("p-admin", 22),
    ]);
    expect(result.fourStraightWeeks).toBe(1);
    expect(result.target).toEqual({ builders: 10, by: "2027-02-28" });
  });

  it("counts opens of non-admin builders' shared projects per week", () => {
    const current = report(
      [],
      [
        { ownerUid: "alice", opens: [daysAgo(1), daysAgo(2), daysAgo(10)] },
        { ownerUid: "bob", opens: [daysAgo(3)] },
        { ownerUid: "carol", opens: [] },
        { ownerUid: "admin", opens: [daysAgo(1)] },
      ],
    ).weeks;
    expect(current.at(-1)).toMatchObject({ sharedOpens: 3, sharesOpened: 2 });
    expect(current.at(-2)).toMatchObject({ sharedOpens: 1, sharesOpened: 1 });
  });
});
