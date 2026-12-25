// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { handoffCreateSchema, handoffView } from "@buffalo/schema";

import { RecordRuleBroken } from "@/projectRecord/core";
import * as ruleAsks from "@/projectRecord/handoffRulesAsks";
import * as handoffStore from "@/projectRecord/handoffStore";
import { planHandoff } from "@/projectRecord/handoffs";
import { personGrant } from "@/projectRecord/store";
import * as teamAsks from "@/teams/asks";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * The handoff routes through their real handlers: who is asking, what they
 * send, and how a broken rule answers. The store's rules run in
 * src/projectRecord/handoffs.test.ts and against the emulator.
 */

const access = stubBuildRouteAccess();

const planned = planHandoff({
  projectId: "p1",
  grant: personGrant("builder-1"),
  create: handoffCreateSchema.parse({
    clientId: "c1",
    ask: "Review the deck",
    to: { kind: "person", id: "bo" },
  }),
  to: { kind: "person", id: "bo" },
  now: new Date("2026-12-14T15:00:00.000Z"),
});
const view = {
  ...handoffView(planned),
  projectName: "Kiln",
  link: "https://buffaloprojects.com/h/x",
  turn: "theirs" as const,
  next: "Who it is handed to has it.",
};
const create = vi.spyOn(handoffStore, "createHandoff").mockResolvedValue(view);
const list = vi
  .spyOn(handoffStore, "listProjectHandoffs")
  .mockResolvedValue({ handoffs: [view], canHandTo: [] });
const steps = vi
  .spyOn(handoffStore, "createSteps")
  .mockResolvedValue([{ ask: "Order clay", handoff: view, error: null }]);
const update = vi.spyOn(handoffStore, "updateHandoff").mockResolvedValue(view);
const waiting = vi.spyOn(handoffStore, "readWaiting").mockResolvedValue({
  waiting: [],
  counts: {},
  total: 0,
  asked: [],
  forYourPerson: [],
  changed: null,
  lastCheckIn: [],
  cursor: "2026-12-14T14:59:00.000Z",
});
const read = vi
  .spyOn(handoffStore, "readHandoff")
  .mockResolvedValue({ ...view, canApprove: true, people: {} });
const answer = vi.spyOn(handoffStore, "answerHandoff").mockResolvedValue(view);
// Not a team ask nor a rule ask: the approval comes back as it was answered.
vi.spyOn(teamAsks, "carryOutTeamAsk").mockImplementation(
  async (_db, _grant, handoff) => handoff,
);
vi.spyOn(ruleAsks, "carryOutRuleAsk").mockImplementation(
  async (_db, _grant, handoff) => handoff,
);
const projectRoute = await import("./route");
const oneRoute = await import("./[handoffId]/route");
const mineRoute = await import("../../../handoffs/route");
const byIdRoute = await import("../../../handoffs/[handoffId]/route");
const consentRoute =
  await import("../../../handoffs/[handoffId]/consent/route");

const base = "https://buffaloprojects.com/api/projects/p1/handoffs";
const params = { params: Promise.resolve({ projectId: "p1" }) };
/** A JSON request; the body is written as JSON text. */
const json = (method: string, body: string, url = base) =>
  new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body,
  });
const person = expect.objectContaining({
  actor: { kind: "person", id: "builder-1" },
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("handoff routes", () => {
  it("lists a project's open handoffs, or all of them", async () => {
    const open = await projectRoute.GET(new Request(base), params);
    expect(open.status).toBe(200);
    expect(await open.json()).toEqual({ handoffs: [view], canHandTo: [] });
    expect(list).toHaveBeenLastCalledWith(expect.anything(), person, "p1", {
      openOnly: true,
    });
    await projectRoute.GET(new Request(`${base}?state=all`), params);
    expect(list).toHaveBeenLastCalledWith(expect.anything(), person, "p1", {
      openOnly: false,
    });
  });

  it("hands off work from the signed-in person", async () => {
    const response = await projectRoute.POST(
      json(
        "POST",
        JSON.stringify({
          clientId: "c1",
          ask: "Review the deck",
          to: { kind: "person", id: "bo" },
        }),
      ),
      params,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ handoff: view });
    expect(create).toHaveBeenCalledWith(
      expect.anything(),
      person,
      "p1",
      {
        clientId: "c1",
        ask: "Review the deck",
        to: { kind: "person", id: "bo" },
        needsPerson: false,
      },
      expect.any(Date),
    );
  });

  it("refuses a malformed handoff before the store", async () => {
    const response = await projectRoute.POST(
      json(
        "POST",
        JSON.stringify({
          clientId: "c1",
          ask: "",
          to: { kind: "team", id: "t" },
        }),
      ),
      params,
    );
    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("moves a handoff, and answers a broken rule with its status", async () => {
    const url = `${base}/h1`;
    const one = {
      params: Promise.resolve({ projectId: "p1", handoffId: "h1" }),
    };
    const moved = await oneRoute.PATCH(
      json(
        "PATCH",
        JSON.stringify({ state: "working", message: "On it" }),
        url,
      ),
      one,
    );
    expect(moved.status).toBe(200);
    expect(update).toHaveBeenCalledWith(
      expect.anything(),
      person,
      "p1",
      "h1",
      { state: "working", message: "On it" },
      expect.any(Date),
    );
    update.mockRejectedValueOnce(
      new RecordRuleBroken("forbidden", "Only a person marks it done"),
    );
    const refused = await oneRoute.PATCH(
      json("PATCH", JSON.stringify({ state: "completed" }), url),
      one,
    );
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: "forbidden" });
  });

  it("reads what is waiting on the caller", async () => {
    const response = await mineRoute.GET(
      new Request("https://buffaloprojects.com/api/handoffs"),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      waiting: [],
      total: 0,
      changed: null,
    });
    expect(waiting).toHaveBeenCalledWith(expect.anything(), person, {
      since: null,
    });
    const since = "2026-12-14T14:59:00.000Z";
    await mineRoute.GET(
      new Request(`https://buffaloprojects.com/api/handoffs?since=${since}`),
    );
    expect(waiting).toHaveBeenLastCalledWith(expect.anything(), person, {
      since,
    });
    const bad = await mineRoute.GET(
      new Request("https://buffaloprojects.com/api/handoffs?since=yesterday"),
    );
    expect(bad.status).toBe(400);
  });

  it("reads one handoff by id, and takes a person's approval", async () => {
    const one = { params: Promise.resolve({ handoffId: "h1" }) };
    const response = await byIdRoute.GET(
      new Request("https://buffaloprojects.com/api/handoffs/h1"),
      one,
    );
    expect(response.status).toBe(200);
    expect(read).toHaveBeenCalledWith(expect.anything(), person, "h1");
    const approved = await consentRoute.POST(
      json(
        "POST",
        JSON.stringify({ approve: true, note: "Go" }),
        "https://buffaloprojects.com/api/handoffs/h1/consent",
      ),
      one,
    );
    expect(approved.status).toBe(200);
    expect(answer).toHaveBeenCalledWith(
      expect.anything(),
      person,
      "h1",
      { approve: true, note: "Go" },
      expect.any(Date),
    );
    const malformed = await consentRoute.POST(
      json(
        "POST",
        JSON.stringify({ approve: "yes" }),
        "https://buffaloprojects.com/api/handoffs/h1/consent",
      ),
      one,
    );
    expect(malformed.status).toBe(400);
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await projectRoute.GET(new Request(base), params)).status).toBe(
      401,
    );
    expect(list).not.toHaveBeenCalled();
  });
});

describe("POST /api/handoffs", () => {
  const url = "https://buffaloprojects.com/api/handoffs";
  const step = { projectId: "p1", ask: "Order clay", by: "2026-12-29" };

  it("sends one check-in's next steps as whoever is asking", async () => {
    const body = { checkIn: "2026-12-22", steps: [step] };
    const response = await mineRoute.POST(
      json("POST", JSON.stringify(body), url),
    );
    expect(response.status).toBe(200);
    expect(steps.mock.calls[0]?.slice(1, 3)).toEqual([person, body]);
    expect(await response.json()).toMatchObject({
      steps: [{ ask: "Order clay", error: null }],
    });
  });

  it.each([
    ["notes along with them", { notes: "What everyone said", steps: [step] }],
    ["a transcript on a step", { steps: [{ ...step, transcript: "So, um" }] }],
    ["no steps", { steps: [] }],
    ["no date", { checkIn: undefined, steps: [step] }],
  ])("refuses %s", async (_what, body) => {
    const response = await mineRoute.POST(
      json("POST", JSON.stringify({ checkIn: "2026-12-22", ...body }), url),
    );
    expect(response.status).toBe(400);
    expect(steps).not.toHaveBeenCalled();
  });

  it("asks someone signed out to sign in", async () => {
    access.subject.mockResolvedValueOnce(null);
    const response = await mineRoute.POST(
      json(
        "POST",
        JSON.stringify({ checkIn: "2026-12-22", steps: [step] }),
        url,
      ),
    );
    expect(response.status).toBe(401);
    expect(steps).not.toHaveBeenCalled();
  });
});
