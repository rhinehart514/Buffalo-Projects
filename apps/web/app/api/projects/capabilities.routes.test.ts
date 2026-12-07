// @vitest-environment node
import {
  fanoutRowSchema,
  recordPipelineSchema,
  recordRunSchema,
  signalsResponseSchema,
} from "@buffalo/schema";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as outcomeStore from "@/projectRecord/outcomeStore";
import * as pipelineStore from "@/projectRecord/pipelineStore";
import * as signalStore from "@/projectRecord/signalStore";
import * as store from "@/projectRecord/store";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * The record's pipelines, fan-out, outcomes and signals routes, through their
 * real handlers: the gate, the person-only rule, body and query parsing, and
 * which store call each makes. The stores are covered against the emulator.
 */

const access = stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");
vi.stubEnv("PROJECT_RECORD_SHARED_OUTCOMES", "");

const person = { kind: "person", id: "builder-1" };
const pipeline = recordPipelineSchema.parse({
  id: "pl1",
  projectId: "p1",
  title: "Ship the pricing page",
  hops: [
    {
      to: { holderId: "builder-1", label: "koda" },
      expects: { kind: "result" },
    },
    { to: { holderId: "builder-1", label: null }, expects: { kind: "result" } },
  ],
  steps: [],
  current: 0,
  state: "running",
  waitingFor: null,
  loopIds: [],
  startedBy: person,
  startedFor: "builder-1",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
});
const run = recordRunSchema.parse({
  id: "r1",
  skill: "seo",
  runner: { holderId: "builder-1", label: "koda" },
  target: { all: true },
  requestedBy: person,
  memberIds: ["builder-1"],
  items: { p1: { loopId: "l1" } },
  createdAt: "2026-12-01T00:00:00.000Z",
  every: null,
  nextAt: null,
  scheduleId: null,
});
const row = fanoutRowSchema.parse({
  projectId: "p1",
  projectName: "RodentRadar",
  status: "done",
  result: "fail",
  line: "Checkout returns 500",
  by: "koda",
  at: "2026-12-01T00:00:00.000Z",
});
const signals = signalsResponseSchema.parse({
  signals: [],
  cursor: "1764547200.000000000",
});

const spies = {
  listPipelines: vi
    .spyOn(pipelineStore, "listPipelines")
    .mockResolvedValue([pipeline]),
  startPipeline: vi
    .spyOn(pipelineStore, "startPipeline")
    .mockResolvedValue(pipeline),
  readPipeline: vi
    .spyOn(pipelineStore, "readPipeline")
    .mockResolvedValue(pipeline),
  actOnPipeline: vi
    .spyOn(pipelineStore, "actOnPipeline")
    .mockResolvedValue(pipeline),
  startFanout: vi.spyOn(outcomeStore, "startFanout").mockResolvedValue(run),
  readFanout: vi
    .spyOn(outcomeStore, "readFanout")
    .mockResolvedValue({ run, rows: [row] }),
  readOutcomes: vi.spyOn(outcomeStore, "readOutcomes").mockResolvedValue([]),
  // Calls through: closed, it answers without touching the database.
  readShared: vi.spyOn(outcomeStore, "readSharedOutcomes"),
  readSignals: vi.spyOn(signalStore, "readSignals").mockResolvedValue(signals),
};

const base = "https://buffaloprojects.com/api/projects";
const params = <T extends Record<string, string>>(value: T) => ({
  params: Promise.resolve(value),
});
const agentRequest = (url: string, init: RequestInit = {}) => {
  vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce({
    actor: {
      kind: "agent",
      keyId: "k1abcd",
      holderId: "builder-1",
      label: "koda",
    },
    principalId: "builder-1",
    scopes: ["read", "record", "loops"],
    projectIds: null,
  });
  return new Request(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer bpk_k1abcd.secretsecretsecretsecret",
    },
  });
};
const hops = [
  { to: { holderId: "builder-1", label: "koda" } },
  { to: { holderId: "builder-1", label: null } },
];

const pipelines = await import("./[projectId]/pipelines/route");
const onePipeline = await import("./[projectId]/pipelines/[pipelineId]/route");
const fanout = await import("./fanout/route");
const oneFanout = await import("./fanout/[runId]/route");
const outcomes = await import("./outcomes/route");
const shared = await import("./outcomes/shared/route");
const signalsRoute = await import("./signals/route");

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

/** Each route turns away the signed out (401) and anyone not in the gate (403). */
async function expectGated(call: () => Promise<Response>) {
  access.subject.mockResolvedValueOnce(null);
  expect((await call()).status).toBe(401);
  vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "someone-else");
  expect((await call()).status).toBe(403);
  vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");
}

describe("pipeline routes", () => {
  it("are gated", async () => {
    await expectGated(() =>
      pipelines.GET(
        new Request(`${base}/p1/pipelines`),
        params({ projectId: "p1" }),
      ),
    );
    await expectGated(() =>
      pipelines.POST(
        jsonRequest(
          `${base}/p1/pipelines`,
          JSON.stringify({ title: "x", hops }),
        ),
        params({ projectId: "p1" }),
      ),
    );
    await expectGated(() =>
      onePipeline.GET(
        new Request(`${base}/p1/pipelines/pl1`),
        params({ projectId: "p1", pipelineId: "pl1" }),
      ),
    );
    await expectGated(() =>
      onePipeline.POST(
        jsonRequest(
          `${base}/p1/pipelines/pl1`,
          JSON.stringify({ action: "stop" }),
        ),
        params({ projectId: "p1", pipelineId: "pl1" }),
      ),
    );
    expect(spies.listPipelines).not.toHaveBeenCalled();
    expect(spies.startPipeline).not.toHaveBeenCalled();
    expect(spies.readPipeline).not.toHaveBeenCalled();
    expect(spies.actOnPipeline).not.toHaveBeenCalled();
  });

  it("lists a project's pipelines and starts one", async () => {
    const listed = await pipelines.GET(
      new Request(`${base}/p1/pipelines`),
      params({ projectId: "p1" }),
    );
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual({ pipelines: [pipeline] });
    expect(spies.listPipelines).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      "p1",
    );

    const started = await pipelines.POST(
      jsonRequest(
        `${base}/p1/pipelines`,
        JSON.stringify({
          title: "Ship the pricing page",
          hops,
          clientId: "c1",
        }),
      ),
      params({ projectId: "p1" }),
    );
    expect(started.status).toBe(200);
    expect(spies.startPipeline).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      "p1",
      {
        title: "Ship the pricing page",
        clientId: "c1",
        hops: hops.map((hop) => ({ ...hop, expects: { kind: "result" } })),
      },
      expect.any(Date),
    );

    // An agent can start one too.
    expect(
      (
        await pipelines.POST(
          agentRequest(`${base}/p1/pipelines`, {
            method: "POST",
            body: JSON.stringify({ loopId: "l1", hops }),
          }),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(200);
  });

  it("turns away bad ids and bodies", async () => {
    expect(
      (
        await pipelines.GET(
          new Request(`${base}/bad%2Fid/pipelines`),
          params({ projectId: "bad/id" }),
        )
      ).status,
    ).toBe(400);
    // Both a title and a loopId, and only one hop.
    for (const body of [
      { title: "x", loopId: "l1", hops },
      { title: "x", hops: hops.slice(0, 1) },
      { title: "x", hops, extra: true },
    ]) {
      expect(
        (
          await pipelines.POST(
            jsonRequest(`${base}/p1/pipelines`, JSON.stringify(body)),
            params({ projectId: "p1" }),
          )
        ).status,
      ).toBe(400);
    }
    expect(
      (
        await pipelines.POST(
          jsonRequest(`${base}/p1/pipelines`, "{not json"),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(400);
    expect(spies.startPipeline).not.toHaveBeenCalled();
  });

  it("reads one pipeline, and lets only a person move it on or stop it", async () => {
    const read = await onePipeline.GET(
      new Request(`${base}/p1/pipelines/pl1`),
      params({ projectId: "p1", pipelineId: "pl1" }),
    );
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual({ pipeline });
    expect(spies.readPipeline).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      "p1",
      "pl1",
    );
    expect(
      (
        await onePipeline.GET(
          new Request(`${base}/p1/pipelines/bad`),
          params({ projectId: "p1", pipelineId: "bad id" }),
        )
      ).status,
    ).toBe(400);

    const advanced = await onePipeline.POST(
      jsonRequest(
        `${base}/p1/pipelines/pl1`,
        JSON.stringify({ action: "advance" }),
      ),
      params({ projectId: "p1", pipelineId: "pl1" }),
    );
    expect(advanced.status).toBe(200);
    expect(spies.actOnPipeline).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      "p1",
      "pl1",
      { action: "advance" },
      expect.any(Date),
    );

    expect(
      (
        await onePipeline.POST(
          jsonRequest(
            `${base}/p1/pipelines/pl1`,
            JSON.stringify({ action: "rewind" }),
          ),
          params({ projectId: "p1", pipelineId: "pl1" }),
        )
      ).status,
    ).toBe(400);

    spies.actOnPipeline.mockClear();
    expect(
      (
        await onePipeline.POST(
          agentRequest(`${base}/p1/pipelines/pl1`, {
            method: "POST",
            body: JSON.stringify({ action: "stop" }),
          }),
          params({ projectId: "p1", pipelineId: "pl1" }),
        )
      ).status,
    ).toBe(403);
    expect(spies.actOnPipeline).not.toHaveBeenCalled();
  });
});

describe("fan-out routes", () => {
  it("are gated", async () => {
    await expectGated(() =>
      fanout.POST(
        jsonRequest(
          `${base}/fanout`,
          JSON.stringify({ skill: "seo", target: { all: true } }),
        ),
      ),
    );
    await expectGated(() =>
      oneFanout.GET(new Request(`${base}/fanout/r1`), params({ runId: "r1" })),
    );
    expect(spies.startFanout).not.toHaveBeenCalled();
    expect(spies.readFanout).not.toHaveBeenCalled();
  });

  it("starts one call across many projects", async () => {
    const started = await fanout.POST(
      jsonRequest(
        `${base}/fanout`,
        JSON.stringify({
          question: "Is checkout up?",
          target: { group: "client" },
          runner: { holderId: "builder-1", label: "koda" },
        }),
      ),
    );
    expect(started.status).toBe(201);
    expect(await started.json()).toEqual({ run });
    expect(spies.startFanout).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      {
        question: "Is checkout up?",
        target: { group: "client" },
        runner: { holderId: "builder-1", label: "koda" },
      },
      expect.any(Date),
    );
    // A skill and a question, or neither, is not a call.
    for (const body of [
      { skill: "seo", question: "x", target: { all: true } },
      { target: { all: true } },
      { skill: "seo", target: { everyone: true } },
    ]) {
      expect(
        (await fanout.POST(jsonRequest(`${base}/fanout`, JSON.stringify(body))))
          .status,
      ).toBe(400);
    }
    expect(spies.startFanout).toHaveBeenCalledTimes(1);
  });

  it("reads a run back as one table with counts", async () => {
    const read = await oneFanout.GET(
      new Request(`${base}/fanout/r1`),
      params({ runId: "r1" }),
    );
    expect(read.status).toBe(200);
    const body: unknown = await read.json();
    expect(body).toEqual({
      run,
      rows: [row],
      summary: expect.stringContaining("1 failing"),
    });
    expect(spies.readFanout).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      "r1",
      expect.any(Date),
    );
    expect(
      (
        await oneFanout.GET(
          new Request(`${base}/fanout/bad`),
          params({ runId: "bad/run" }),
        )
      ).status,
    ).toBe(400);
  });
});

describe("outcome routes", () => {
  it("are gated", async () => {
    await expectGated(() => outcomes.GET(new Request(`${base}/outcomes`)));
    await expectGated(() => shared.GET(new Request(`${base}/outcomes/shared`)));
    expect(spies.readOutcomes).not.toHaveBeenCalled();
    expect(spies.readShared).not.toHaveBeenCalled();
  });

  it("reads outcomes with only the filters given, and says whether the pool is open", async () => {
    const read = await outcomes.GET(
      new Request(
        `${base}/outcomes?projectId=p1&stage=live&limit=5&q=x&measure=`,
      ),
    );
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual({ outcomes: [], pool: false });
    expect(spies.readOutcomes).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      { projectId: "p1", stage: "live", limit: 5 },
      expect.any(Date),
    );

    vi.stubEnv("PROJECT_RECORD_SHARED_OUTCOMES", "true");
    const open = await outcomes.GET(
      new Request(`${base}/outcomes?group=client&measure=signups`),
    );
    vi.stubEnv("PROJECT_RECORD_SHARED_OUTCOMES", "");
    expect(await open.json()).toEqual({ outcomes: [], pool: true });
    expect(spies.readOutcomes).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      { group: "client", measure: "signups", limit: 20 },
      expect.any(Date),
    );

    for (const query of [
      "limit=0",
      "limit=101",
      "stage=famous",
      "projectId=a%2Fb",
    ]) {
      expect(
        (await outcomes.GET(new Request(`${base}/outcomes?${query}`))).status,
      ).toBe(400);
    }
  });

  it("keeps the shared pool closed until PROJECT_RECORD_SHARED_OUTCOMES is set", async () => {
    const closed = await shared.GET(new Request(`${base}/outcomes/shared`));
    expect(closed.status).toBe(200);
    expect(await closed.json()).toEqual({
      open: false,
      sharing: false,
      lines: [],
    });
    expect(spies.readShared).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
    );

    vi.stubEnv("PROJECT_RECORD_SHARED_OUTCOMES", "true");
    spies.readShared.mockResolvedValueOnce({
      open: true,
      sharing: true,
      lines: [],
    });
    const open = await shared.GET(new Request(`${base}/outcomes/shared`));
    vi.stubEnv("PROJECT_RECORD_SHARED_OUTCOMES", "");
    expect(await open.json()).toEqual({ open: true, sharing: true, lines: [] });
  });
});

describe("signals route", () => {
  it("is gated", async () => {
    await expectGated(() => signalsRoute.GET(new Request(`${base}/signals`)));
    expect(spies.readSignals).not.toHaveBeenCalled();
  });

  it("starts from now without a cursor, and does not wait unless asked", async () => {
    const read = await signalsRoute.GET(new Request(`${base}/signals`));
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual(signals);
    expect(spies.readSignals).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      { since: undefined, waitSeconds: 0 },
      expect.any(Date),
    );
  });

  it("reads after a cursor and holds the request open for the wait asked", async () => {
    expect(
      (
        await signalsRoute.GET(
          agentRequest(`${base}/signals?since=1764547200.000000000&wait=25`),
        )
      ).status,
    ).toBe(200);
    expect(spies.readSignals).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actor: expect.objectContaining({ kind: "agent", keyId: "k1abcd" }),
      }),
      { since: "1764547200.000000000", waitSeconds: 25 },
      expect.any(Date),
    );
  });

  it("turns away a made-up cursor or a wait out of range", async () => {
    for (const query of ["since=yesterday", "wait=26", "wait=-1", "wait=1.5"]) {
      expect(
        (await signalsRoute.GET(new Request(`${base}/signals?${query}`)))
          .status,
      ).toBe(400);
    }
    expect(spies.readSignals).not.toHaveBeenCalled();
  });
});
