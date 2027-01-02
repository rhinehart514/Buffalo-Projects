// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as addedStore from "@/projectRecord/addedStore";
import * as cards from "@/projectRecord/cards";
import * as joins from "@/projectRecord/joins";
import * as lineage from "@/projectRecord/lineage";
import * as people from "@/projectRecord/people";
import * as photoStore from "@/projectRecord/photoStore";
import * as readings from "@/projectRecord/readings";
import * as starters from "@/projectRecord/starterStore";
import * as store from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * Back burner, fork and cards through their real handlers. Cards sit behind
 * PROJECT_CARDS_OPEN: off, every card route answers 404, no store call is
 * made, and the project read carries no card at all.
 */

stubBuildRouteAccess();

const project = {
  id: "p1",
  name: "RodentRadar",
  line: "",
  status: "active" as const,
  visibility: "private" as const,
  members: { "builder-1": "owner" as const },
  memberIds: ["builder-1"],
  createdAt: "2026-12-01T00:00:00.000Z",
  createdBy: { kind: "person" as const, id: "builder-1" },
  updatedAt: "2026-12-01T00:00:00.000Z",
  revision: 1,
  groups: [],
  shareOutcomes: false,
  brief: { version: 1, lines: [], boundaries: {} },
};
const state = {
  stage: "idea" as const,
  publicStage: "idea" as const,
  lastMovementAt: null,
  quiet: false,
  measures: [],
  failingChecks: [],
  attention: [],
  activeAgents: [],
};
const card = {
  id: "c".repeat(24),
  projectId: "p1",
  line: "Traps that text you",
  charts: ["days" as const],
  madeAt: "2026-12-14T00:00:00.000Z",
  updatedAt: "2026-12-14T00:00:00.000Z",
};

const spies = {
  starters: vi
    .spyOn(starters, "readStarters")
    .mockResolvedValue(new Map([[project.id, "builder-1"]])),
  added: vi.spyOn(addedStore, "readAdded").mockResolvedValue([]),
  photos: vi.spyOn(photoStore, "readPhotos").mockResolvedValue([]),
  brief: vi.spyOn(store, "readBrief").mockResolvedValue({
    project,
    sources: [],
    state,
    recent: [],
    seen: { at: null, newByOthers: 0 },
  }),
  readings: vi
    .spyOn(readings, "readProjectReadings")
    .mockImplementation(async () =>
      readings.readingsFrom([], [], new Date("2026-12-14T17:00:00Z")),
    ),
  people: vi.spyOn(people, "readPeople").mockResolvedValue({}),
  joinAsks: vi
    .spyOn(joins, "readJoinAsks")
    .mockResolvedValue({ people: [], asks: [] }),
  lineage: vi.spyOn(lineage, "readLineage").mockResolvedValue({
    from: { id: "p0", name: "Older idea", at: "2026-12-10T00:00:00.000Z" },
    forks: [],
  }),
  fork: vi
    .spyOn(lineage, "forkProject")
    .mockResolvedValue({ ...project, id: "p2" }),
  ownCard: vi.spyOn(cards, "readOwnCard").mockResolvedValue(card),
  save: vi.spyOn(cards, "saveCard").mockResolvedValue(card),
  remove: vi.spyOn(cards, "removeCard").mockResolvedValue(undefined),
  publicCard: vi.spyOn(cards, "readPublicCard").mockResolvedValue({
    name: "RodentRadar",
    line: "Traps that text you",
    stage: "idea",
    from: "2026-09-22",
    charts: [],
  }),
};

const base = "https://buffaloprojects.com/api";
const params = <T extends Record<string, string>>(value: T) => ({
  params: Promise.resolve(value),
});
const agentHeaders = {
  Authorization: "Bearer bpk_k1abcd.secretsecretsecretsecret",
};
function asAgent() {
  vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce({
    actor: {
      kind: "agent",
      keyId: "k1abcd",
      holderId: "builder-1",
      label: "koda",
    },
    principalId: "builder-1",
    scopes: ["read", "record", "sources", "manage"],
    projectIds: null,
  });
}

const one = await import("./[projectId]/route");
const fork = await import("./[projectId]/fork/route");
const ownCard = await import("./[projectId]/card/route");
const publicCard = await import("../cards/[cardId]/route");
const cardPage = await import("../../(link)/c/[cardId]/page");

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PROJECT_CARDS_OPEN", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("back burner and fork", () => {
  it("reads a project with its lineage and skeleton slots", async () => {
    const read = await one.GET(
      new Request(`${base}/projects/p1`),
      params({ projectId: "p1" }),
    );
    const body = await read.json();
    expect(body.lineage.from).toEqual({
      id: "p0",
      name: "Older idea",
      at: "2026-12-10T00:00:00.000Z",
    });
    expect(body.measures.backBurner).toBe(false);
    expect(
      body.measures.skeleton.map((t: { track: string }) => t.track),
    ).toEqual(["software", "made"]);
  });

  it("forks for a signed-in person and never for a key", async () => {
    const made = await fork.POST(
      jsonRequest(
        `${base}/projects/p1/fork`,
        JSON.stringify({ name: "RodentRadar for barns" }),
      ),
      params({ projectId: "p1" }),
    );
    expect(made.status).toBe(201);
    expect(spies.fork).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "p1",
      { name: "RodentRadar for barns" },
      expect.any(Date),
    );
    asAgent();
    const byKey = await fork.POST(
      new Request(`${base}/projects/p1/fork`, {
        method: "POST",
        headers: { ...agentHeaders, "Content-Type": "application/json" },
        body: "{}",
      }),
      params({ projectId: "p1" }),
    );
    expect(byKey.status).toBe(403);
    expect(spies.fork).toHaveBeenCalledTimes(1);
  });
});

describe("cards with PROJECT_CARDS_OPEN off", () => {
  it("answers 404 on every card route and touches no card", async () => {
    const p = params({ projectId: "p1" });
    const put = jsonRequest(
      `${base}/projects/p1/card`,
      JSON.stringify({ line: "x", charts: [] }),
      "PUT",
    );
    expect(
      (await ownCard.GET(new Request(`${base}/projects/p1/card`), p)).status,
    ).toBe(404);
    expect((await ownCard.PUT(put, p)).status).toBe(404);
    expect(
      (
        await ownCard.DELETE(
          new Request(`${base}/projects/p1/card`, { method: "DELETE" }),
          p,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await publicCard.GET(
          new Request(`${base}/cards/${card.id}`),
          params({ cardId: card.id }),
        )
      ).status,
    ).toBe(404);
    await expect(
      cardPage.default({ params: Promise.resolve({ cardId: card.id }) }),
    ).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/u);
    for (const spy of [spies.ownCard, spies.save, spies.remove]) {
      expect(spy).not.toHaveBeenCalled();
    }
    expect(spies.publicCard).not.toHaveBeenCalled();
  });

  it("marks the card page never to be indexed or followed", () => {
    expect(cardPage.metadata.robots).toMatchObject({
      index: false,
      follow: false,
    });
  });

  it("leaves the card out of the project read entirely", async () => {
    const read = await one.GET(
      new Request(`${base}/projects/p1`),
      params({ projectId: "p1" }),
    );
    expect(await read.json()).not.toHaveProperty("card");
    expect(spies.ownCard).not.toHaveBeenCalled();
  });

  it("is closed in the store itself, whoever calls it", async () => {
    spies.publicCard.mockRestore();
    expect(cards.projectCardsOpen()).toBe(false);
    await expect(
      cards.readPublicCard(adminDb, card.id, new Date()),
    ).resolves.toBeNull();
  });
});

describe("cards with PROJECT_CARDS_OPEN=1", () => {
  it("lets an owner make one, never a key, and reads it with the project", async () => {
    vi.stubEnv("PROJECT_CARDS_OPEN", "1");
    const p = params({ projectId: "p1" });
    const body = JSON.stringify({
      line: "Traps that text you",
      charts: ["days"],
    });
    expect(
      (
        await ownCard.PUT(
          jsonRequest(`${base}/projects/p1/card`, body, "PUT"),
          p,
        )
      ).status,
    ).toBe(200);
    expect(spies.save).toHaveBeenCalledTimes(1);
    asAgent();
    const byKey = await ownCard.PUT(
      new Request(`${base}/projects/p1/card`, {
        method: "PUT",
        headers: { ...agentHeaders, "Content-Type": "application/json" },
        body,
      }),
      p,
    );
    expect(byKey.status).toBe(403);
    const read = await one.GET(new Request(`${base}/projects/p1`), p);
    expect((await read.json()).card).toEqual(card);
  });
});
