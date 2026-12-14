// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { handoffCreateSchema, handoffView } from "@buffalo/schema";

import { RecordRuleBroken } from "@/projectRecord/core";
import * as handoffStore from "@/projectRecord/handoffStore";
import { planHandoff } from "@/projectRecord/handoffs";
import { personGrant } from "@/projectRecord/store";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * The handoff routes through their real handlers: who is asking, what they
 * send, and how a broken rule answers. The store's rules run in
 * src/projectRecord/handoffs.test.ts and against the emulator.
 */

const access = stubBuildRouteAccess();

const view = handoffView(
  planHandoff({
    projectId: "p1",
    grant: personGrant("builder-1"),
    create: handoffCreateSchema.parse({
      clientId: "c1",
      ask: "Review the deck",
      to: { kind: "person", id: "bo" },
    }),
    to: { kind: "person", id: "bo" },
    now: new Date("2026-12-14T15:00:00.000Z"),
  }),
);
const create = vi.spyOn(handoffStore, "createHandoff").mockResolvedValue(view);
const list = vi
  .spyOn(handoffStore, "listProjectHandoffs")
  .mockResolvedValue([view]);
const update = vi.spyOn(handoffStore, "updateHandoff").mockResolvedValue(view);
const waiting = vi.spyOn(handoffStore, "readWaiting").mockResolvedValue({
  waiting: [],
  counts: {},
  total: 0,
  asked: [],
});
const projectRoute = await import("./route");
const oneRoute = await import("./[handoffId]/route");
const mineRoute = await import("../../../handoffs/route");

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
    expect(await open.json()).toEqual({ handoffs: [view] });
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
    expect(await response.json()).toEqual({
      waiting: [],
      counts: {},
      total: 0,
      asked: [],
    });
    expect(waiting).toHaveBeenCalledWith(expect.anything(), person);
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await projectRoute.GET(new Request(base), params)).status).toBe(
      401,
    );
    expect(list).not.toHaveBeenCalled();
  });
});
