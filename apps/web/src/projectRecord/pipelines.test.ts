import type {
  Actor,
  RecordEvent,
  RecordLoop,
  RecordPipeline,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  actsFor,
  chainLine,
  hopBody,
  hopResult,
  onHopClosed,
  progressWord,
} from "./pipelines";

const koda: Actor = {
  kind: "agent",
  keyId: "k1",
  holderId: "noah",
  label: "koda",
};
const swarm: Actor = {
  kind: "agent",
  keyId: "k2",
  holderId: "jacob",
  label: "swarm",
};
const jacob: Actor = { kind: "person", id: "jacob" };

const start = "2026-12-07T10:00:00.000Z";

function event(
  actor: Actor,
  kind: RecordEvent["kind"],
  title: string,
  at: string,
  check: { name: string; result: string; simulated: boolean } | null = null,
): RecordEvent {
  return {
    id: `${kind}-${title}`.replace(/[^A-Za-z0-9_-]/gu, "-"),
    projectId: "p1",
    kind,
    title,
    body: null,
    at,
    recordedAt: at,
    actor,
    holderId: actor.kind === "agent" ? actor.holderId : null,
    sourceId: null,
    url: null,
    data: check,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

function pipeline(overrides: Partial<RecordPipeline> = {}): RecordPipeline {
  return {
    id: "pl1",
    projectId: "p1",
    title: "Ship the pricing page",
    hops: [
      { to: { holderId: "noah", label: "koda" }, expects: { kind: "result" } },
      {
        to: { holderId: "jacob", label: "swarm" },
        expects: { kind: "check", name: "smoke" },
      },
      { to: { holderId: "jacob", label: null }, expects: { kind: "result" } },
    ],
    steps: [
      {
        loopId: "l0",
        startedAt: start,
        finishedAt: null,
        outcome: null,
        result: null,
      },
      {
        loopId: null,
        startedAt: null,
        finishedAt: null,
        outcome: null,
        result: null,
      },
      {
        loopId: null,
        startedAt: null,
        finishedAt: null,
        outcome: null,
        result: null,
      },
    ],
    current: 0,
    state: "running",
    waitingFor: null,
    loopIds: ["l0"],
    startedBy: jacob,
    startedFor: "jacob",
    createdAt: start,
    updatedAt: start,
    ...overrides,
  };
}

function closed(
  id: string,
  outcome: "done" | "dropped",
  by: Actor = koda,
): RecordLoop {
  return {
    id,
    projectId: "p1",
    kind: "task",
    needs: "any",
    title: "Ship the pricing page",
    state: "closed",
    openedBy: jacob,
    openedAt: start,
    openEventId: id,
    claim: null,
    outcome,
    closedBy: by,
    closedAt: "2026-12-07T11:00:00.000Z",
    evidence: [],
    revision: 3,
  };
}

describe("who does a hop", () => {
  it("matches the named agent, any of a person's agents, or the person", () => {
    expect(actsFor({ holderId: "noah", label: "koda" }, koda)).toBe(true);
    expect(actsFor({ holderId: "noah", label: "other" }, koda)).toBe(false);
    expect(actsFor({ holderId: "noah", label: null }, koda)).toBe(true);
    expect(actsFor({ holderId: "jacob", label: null }, jacob)).toBe(true);
    expect(actsFor({ holderId: "noah", label: null }, jacob)).toBe(false);
    expect(
      actsFor({ holderId: "noah", label: null }, { kind: "system", job: "x" }),
    ).toBe(false);
  });
});

describe("what a hop left behind", () => {
  it("takes the newest thing the hop's own actor recorded since it started", () => {
    const events = [
      event(koda, "note", "Too early", "2026-12-07T09:00:00.000Z"),
      event(swarm, "note", "Someone else's", "2026-12-07T10:30:00.000Z"),
      event(koda, "note", "Drafted the copy", "2026-12-07T10:20:00.000Z"),
      event(koda, "note", "Final copy is in", "2026-12-07T10:40:00.000Z"),
    ];
    expect(
      hopResult({
        hop: pipeline().hops[0]!,
        startedAt: start,
        events,
        closedBy: koda,
      }),
    ).toBe("Final copy is in");
    expect(
      hopResult({
        hop: pipeline().hops[0]!,
        startedAt: start,
        events: [],
        closedBy: koda,
      }),
    ).toBeNull();
  });

  it("needs the named check passing, by that hop, for a check hop", () => {
    const hop = pipeline().hops[1]!;
    const check = (result: string, name = "Smoke") =>
      event(swarm, "check", `${name} ${result}`, "2026-12-07T10:30:00.000Z", {
        name,
        result,
        simulated: false,
      });
    expect(
      hopResult({
        hop,
        startedAt: start,
        events: [check("fail")],
        closedBy: swarm,
      }),
    ).toBeNull();
    expect(
      hopResult({
        hop,
        startedAt: start,
        events: [check("pass", "seo")],
        closedBy: swarm,
      }),
    ).toBeNull();
    expect(
      hopResult({
        hop,
        startedAt: start,
        events: [check("pass")],
        closedBy: swarm,
      }),
    ).toBe("Smoke pass");
  });

  it("counts a person closing their own hop as their result", () => {
    const hop = pipeline().hops[2]!;
    expect(
      hopResult({ hop, startedAt: start, events: [], closedBy: jacob }),
    ).toBe("Done");
    expect(
      hopResult({ hop, startedAt: start, events: [], closedBy: koda }),
    ).toBeNull();
  });
});

describe("a hop's item closing", () => {
  const note = event(koda, "note", "Copy is in", "2026-12-07T10:40:00.000Z");

  it("moves on with the result, finishes after the last hop, and stops on a drop", () => {
    expect(
      onHopClosed({
        pipeline: pipeline(),
        loop: closed("l0", "done"),
        events: [note],
      }),
    ).toEqual({
      kind: "advance",
      step: 0,
      result: "Copy is in",
    });
    expect(
      onHopClosed({
        pipeline: pipeline(),
        loop: closed("l0", "dropped"),
        events: [note],
      }),
    ).toEqual({
      kind: "stop",
      step: 0,
    });
    const last = pipeline({
      current: 2,
      loopIds: ["l0", "l1", "l2"],
      steps: pipeline().steps.map((s, i) => ({
        ...s,
        loopId: `l${i}`,
        startedAt: start,
      })),
    });
    expect(
      onHopClosed({
        pipeline: last,
        loop: closed("l2", "done", jacob),
        events: [],
      }),
    ).toEqual({
      kind: "finish",
      step: 2,
      result: "Done",
    });
  });

  it("waits for a person when the hop left nothing behind", () => {
    expect(
      onHopClosed({
        pipeline: pipeline(),
        loop: closed("l0", "done"),
        events: [],
      }),
    ).toEqual({
      kind: "wait",
      step: 0,
      why: "Step 1 closed without a result",
    });
  });

  it("ignores a close it already handled, an item not now working, and a chain that's waiting", () => {
    const moved = pipeline({
      current: 1,
      steps: pipeline().steps.map((s, i) =>
        i === 0 ? { ...s, finishedAt: start, outcome: "done" } : s,
      ),
    });
    expect(
      onHopClosed({
        pipeline: moved,
        loop: closed("l0", "done"),
        events: [note],
      }).kind,
    ).toBe("ignore");
    expect(
      onHopClosed({
        pipeline: pipeline({ state: "waiting" }),
        loop: closed("l0", "done"),
        events: [note],
      }).kind,
    ).toBe("ignore");
    expect(
      onHopClosed({
        pipeline: pipeline(),
        loop: closed("elsewhere", "done"),
        events: [note],
      }).kind,
    ).toBe("ignore");
  });
});

describe("how a pipeline reads", () => {
  it("names its chain and where it stands", () => {
    expect(chainLine(pipeline().hops, (to) => to.label ?? to.holderId)).toBe(
      "koda → swarm → jacob",
    );
    expect(progressWord(pipeline({ current: 1 }))).toBe("2 of 3");
    expect(progressWord(pipeline({ state: "done", current: 2 }))).toBe(
      "done, 3 of 3",
    );
    expect(progressWord(pipeline({ state: "stopped", current: 1 }))).toBe(
      "stopped at 2 of 3",
    );
  });

  it("tells each hop where it sits and what the last one left", () => {
    expect(
      hopBody({
        step: 1,
        total: 3,
        from: "koda",
        result: "Copy is in",
        expects: { kind: "check", name: "smoke" },
        body: null,
      }),
    ).toBe(
      "Step 2 of 3. Leave a passing smoke check when you close it.\n\nFrom koda:\nCopy is in",
    );
  });
});
