import { describe, expect, it } from "vitest";
import { z } from "zod";

import type {
  giveBackSchema,
  hostCommandSchema,
  takeSpotSchema,
} from "./lineup";
import {
  applyHostCommand,
  EMPTY_LINEUP,
  type Lineup,
  type LineupEvent,
  MAX_LINEUP_ENTRIES,
} from "./lineup";
import {
  createLineupHandler,
  type LineupDeps,
  LineupRefusal,
} from "./lineupHandler";

const ORIGIN = "https://buffaloprojects.com";
const START = Date.parse("2026-11-24T18:00:00-05:00");
const EVENT: LineupEvent = {
  host: { kind: "organization", organizationId: "org-1" },
  slotMinutes: 3,
  startsAt: START,
  endsAt: Date.parse("2026-11-24T20:00:00-05:00"),
};

function memoryStore() {
  let lineup: Lineup = EMPTY_LINEUP;
  return {
    get: () => lineup,
    store: {
      read: async () => lineup,
      update: async (_id: string, change: (current: Lineup) => Lineup) => {
        lineup = change(lineup);
        return lineup;
      },
    },
  };
}

function setup(overrides: Partial<LineupDeps> = {}) {
  const memory = memoryStore();
  const handler = createLineupHandler({
    siteOrigin: ORIGIN,
    allowRequestOrigin: false,
    eventFor: async (id) => (id === "posted-night" ? EVENT : null),
    authenticate: async (request) =>
      request.headers.get("authorization")?.slice(7) ?? null,
    isHost: async (uid) => uid === "host-uid",
    projectSpot: async (uid, projectId) =>
      uid === "maker-uid" && projectId === "snowline"
        ? { name: "Snowline!", link: "https://snowline.app/" }
        : null,
    limit: async () => null,
    store: memory.store,
    now: () => START - 60_000,
    ...overrides,
  });
  return { handler, memory };
}

type Body =
  | z.input<typeof takeSpotSchema>
  | z.input<typeof giveBackSchema>
  | z.input<typeof hostCommandSchema>;

function request(method: string, body?: Body, uid?: string) {
  const headers = new Headers({
    origin: ORIGIN,
    "content-type": "application/json",
  });
  if (uid) {
    headers.set("authorization", `Bearer ${uid}`);
  }
  return new Request(`${ORIGIN}/api/events/posted-night/lineup`, {
    method,
    headers,
    body: body === undefined ? null : JSON.stringify(body),
  });
}

const spotSchema = z
  .object({ id: z.string(), token: z.string() })
  .catch({ id: "", token: "" });

async function take(
  handler: ReturnType<typeof setup>["handler"],
  name: string,
  link = "",
) {
  const response = await handler.POST(
    request("POST", { name, link, website: "" }),
    "posted-night",
  );
  return {
    status: response.status,
    body: spotSchema.parse(await response.json()),
  };
}

describe("a native event's lineup", () => {
  it("takes a spot with a name and an optional link, in order, with an estimated time", async () => {
    const { handler } = setup();
    expect((await take(handler, "Dana", "github.com/dana/rig")).status).toBe(
      201,
    );
    await take(handler, "Sam");
    const body = await (
      await handler.GET(request("GET"), "posted-night")
    ).json();
    expect(body.entries).toEqual([
      {
        id: expect.any(String),
        name: "Dana",
        link: "https://github.com/dana/rig",
        about: "6:00 PM",
      },
      { id: expect.any(String), name: "Sam", link: null, about: "6:03 PM" },
    ]);
    expect(body.canHost).toBe(false);
    expect(JSON.stringify(body)).not.toContain("tokenHash");
  });

  it("refuses a link with credentials or a scheme other than http", async () => {
    const { handler } = setup();
    expect((await take(handler, "Dana", "javascript:alert(1)")).status).toBe(
      400,
    );
    expect((await take(handler, "Dana", "https://a:b@x.com")).status).toBe(400);
  });

  it("saves nothing for a bot that fills the hidden field", async () => {
    const { handler, memory } = setup();
    const response = await handler.POST(
      request("POST", { name: "Bot", website: "spam.example" }),
      "posted-night",
    );
    expect(response.status).toBe(201);
    expect(memory.get().entries).toHaveLength(0);
  });

  it("refuses a request from another site", async () => {
    const { handler } = setup();
    const response = await handler.POST(
      new Request(`${ORIGIN}/api/events/posted-night/lineup`, {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: JSON.stringify({ name: "Dana", website: "" }),
      }),
      "posted-night",
    );
    expect(response.status).toBe(403);
  });

  it("gives a spot back only with its own token", async () => {
    const { handler, memory } = setup();
    const dana = (await take(handler, "Dana")).body;
    const sam = (await take(handler, "Sam")).body;
    const wrong = await handler.DELETE(
      request("DELETE", { id: dana.id, token: sam.token }),
      "posted-night",
    );
    expect(wrong.status).toBe(403);
    const right = await handler.DELETE(
      request("DELETE", { id: dana.id, token: dana.token }),
      "posted-night",
    );
    expect(right.status).toBe(200);
    expect(memory.get().entries.map(({ name }) => name)).toEqual(["Sam"]);
  });

  it("stops taking spots once the night is over and when it is full", async () => {
    const over = setup({ now: () => EVENT.endsAt! + 1 });
    expect((await take(over.handler, "Late")).status).toBe(409);

    const { handler, memory } = setup();
    for (let index = 0; index < MAX_LINEUP_ENTRIES; index += 1) {
      await take(handler, `Person ${index}`);
    }
    expect((await take(handler, "One more")).status).toBe(409);
    expect(memory.get().entries).toHaveLength(MAX_LINEUP_ENTRIES);
  });

  it("answers 404 for an event without a lineup", async () => {
    const { handler } = setup();
    const response = await handler.GET(request("GET"), "posted-other");
    expect(response.status).toBe(404);
  });

  it("lets only the host reorder, remove and move now", async () => {
    const { handler, memory } = setup();
    await take(handler, "Dana");
    const sam = (await take(handler, "Sam")).body;

    const stranger = await handler.PATCH(
      request("PATCH", { op: "next" }, "someone-else"),
      "posted-night",
    );
    expect(stranger.status).toBe(403);
    const signedOut = await handler.PATCH(
      request("PATCH", { op: "next" }),
      "posted-night",
    );
    expect(signedOut.status).toBe(403);
    expect(memory.get().nowId).toBeNull();

    const moved = await handler.PATCH(
      request("PATCH", { op: "move", id: sam.id, to: 0 }, "host-uid"),
      "posted-night",
    );
    const body = await moved.json();
    expect(body.canHost).toBe(true);
    expect(body.entries.map(({ name }: { name: string }) => name)).toEqual([
      "Sam",
      "Dana",
    ]);

    await handler.PATCH(
      request("PATCH", { op: "next" }, "host-uid"),
      "posted-night",
    );
    expect(memory.get().nowId).toBe(sam.id);
    await handler.PATCH(
      request("PATCH", { op: "remove", id: sam.id }, "host-uid"),
      "posted-night",
    );
    expect(memory.get().entries.map(({ name }) => name)).toEqual(["Dana"]);
    // "Now" moves on to whoever was next.
    expect(memory.get().nowId).toBe(memory.get().entries[0]!.id);
  });

  it("turns a store refusal into its own answer", async () => {
    const { handler } = setup({
      store: {
        read: async () => EMPTY_LINEUP,
        update: async () => {
          throw new LineupRefusal("The lineup is full.", 409);
        },
      },
    });
    expect((await take(handler, "Dana")).status).toBe(409);
  });
});

describe("moving now through the lineup", () => {
  const entry = (id: string) => ({
    id,
    name: id,
    link: null,
    tokenHash: "",
    createdAt: "",
  });
  const lineup: Lineup = {
    entries: [entry("a"), entry("b")],
    nowId: null,
    done: false,
  };

  it("goes from nobody to the first, through the last, to done, and back", () => {
    const first = applyHostCommand(lineup, { op: "next" });
    expect(first.nowId).toBe("a");
    const second = applyHostCommand(first, { op: "next" });
    expect(second.nowId).toBe("b");
    const done = applyHostCommand(second, { op: "next" });
    expect(done).toMatchObject({ nowId: null, done: true });
    expect(applyHostCommand(done, { op: "next" })).toBe(done);
    expect(applyHostCommand(done, { op: "previous" }).nowId).toBe("b");
    expect(applyHostCommand(first, { op: "previous" }).nowId).toBeNull();
  });
});

describe("a project taking a spot", () => {
  const forProject = (uid?: string, projectId = "snowline") =>
    request(
      "POST",
      { name: "typed", link: "evil.example", website: "", projectId },
      uid,
    );

  it("joins with the project's own name and link, never what was typed, and keeps the project private", async () => {
    const { handler, memory } = setup();
    const response = await handler.POST(
      forProject("maker-uid"),
      "posted-night",
    );
    expect(response.status).toBe(201);
    expect(memory.get().entries[0]).toMatchObject({
      name: "Snowline",
      link: "https://snowline.app/",
      projectId: "snowline",
    });
    const body = await (
      await handler.GET(request("GET"), "posted-night")
    ).json();
    expect(JSON.stringify(body)).not.toContain("projectId");
  });

  it("asks for sign-in, refuses anyone not on the project, and holds one spot per project", async () => {
    const { handler, memory } = setup();
    expect(
      (await handler.POST(forProject(undefined), "posted-night")).status,
    ).toBe(401);
    expect(
      (await handler.POST(forProject("stranger"), "posted-night")).status,
    ).toBe(403);
    await handler.POST(forProject("maker-uid"), "posted-night");
    const again = await handler.POST(forProject("maker-uid"), "posted-night");
    expect(again.status).toBe(409);
    expect(memory.get().entries).toHaveLength(1);
  });
});
