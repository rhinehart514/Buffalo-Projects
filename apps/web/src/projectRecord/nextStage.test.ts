import {
  sourceKindSchema,
  type RecordEvent,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { stageFrom } from "./core";
import { nextStageOf } from "./nextStage";

const T = "2026-12-20T00:00:00.000Z";
const active = { status: "active" } as const;

const source = (kind: SourceKind): RecordSource => ({
  id: kind,
  projectId: "p1",
  kind,
  key: `${kind}:x`,
  label: kind,
  url: null,
  countsPublicly: true,
  attachedBy: { kind: "person", id: "ana" },
  attachedAt: T,
});

const read = (
  kind: RecordEvent["kind"],
  from: SourceKind,
  data: RecordEvent["data"] = null,
): RecordEvent => ({
  id: `${from}-${kind}`,
  projectId: "p1",
  kind,
  title: "x",
  body: null,
  at: T,
  recordedAt: T,
  actor: { kind: "source", sourceId: from, adapter: from },
  holderId: null,
  sourceId: from,
  url: null,
  data,
  contentHash: "x",
  supersedeKey: null,
  loopId: null,
  expiresAt: null,
  published: false,
});

/** The first thing each kind's own reader writes (read/write.ts, read/public.ts, connectors/). */
const WRITES: Partial<Record<SourceKind, RecordEvent>> = {
  repo: read("commit", "repo"),
  site: read("check", "site", {
    name: "Site answers",
    result: "pass",
    simulated: false,
  }),
  package: read("release", "package"),
  store: read("release", "store"),
  channel: read("release", "channel"),
  events: read("release", "events"),
  campaign: read("release", "campaign"),
  payments: read("order", "payments", {
    amount: 12,
    currency: "usd",
    live: true,
  }),
  analytics: read("measure", "analytics", {
    name: "People reached",
    value: 40,
    unit: "",
  }),
};

describe("what an Idea has left", () => {
  it.each(sourceKindSchema.options)(
    "counts a linked %s exactly when what is read from it moves the Stage",
    (kind) => {
      const event = WRITES[kind];
      const moves = stageFrom(event ? [event] : [], [source(kind)]) !== "idea";
      const next = nextStageOf(active, "idea", [{ kind }])!;
      expect(next.items[0]!.done).toBe(moves);
      expect(
        nextStageOf(active, "idea", [])!.items[0]!.kinds!.includes(kind),
      ).toBe(moves);
    },
  );

  it("asks someone who doesn't code for any place the work shows up, never a repo only", () => {
    const next = nextStageOf(active, "idea", [])!;
    expect(next.items.map((item) => item.label)).toEqual([
      "A place the work shows up linked, such as a site, shop, channel or repo",
      "Something read from it",
    ]);
  });

  it("says what is read from the kind they linked", () => {
    const second = (kind: SourceKind) =>
      nextStageOf(active, "idea", [{ kind }])!.items[1]!.label;
    expect(second("store")).toBe("Read from it: a product listed");
    expect(second("repo")).toBe("Read from it: a commit");
  });
});

describe("what a project being built has left to go Live", () => {
  it.each([
    ["site", true],
    ["package", true],
    // Its repo is what made it Building; the next step says a deploy counts.
    ["repo", false],
    ["store", false],
  ] as const)("a linked %s is a step done: %s", (kind, done) => {
    const next = nextStageOf(active, "building", [{ kind }])!;
    expect(next.items[0]!.done).toBe(done);
  });

  it("names the release Stage counts, not only a site or deploy", () => {
    expect(
      nextStageOf(active, "building", [])!.items.map((item) => item.label),
    ).toEqual([
      "A site or package linked",
      "The site passes a real check, or a deploy or release is read",
    ]);
    expect(stageFrom([read("release", "repo")], [source("repo")])).toBe("live");
  });
});
