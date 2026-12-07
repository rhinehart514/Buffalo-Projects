// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  giveSpotBack,
  heldSpots,
  LineupError,
  moveLineup,
  readLineup,
  rememberSpots,
  takeSpot,
  type LineupView,
} from "./lineupClient";

const VIEW = {
  entries: [{ id: "a1", name: "Dana", link: null, about: "6:00 PM" }],
  nowId: null,
  done: false,
  open: true,
  full: false,
  slotMinutes: 3,
  canHost: false,
};

const calls: { url: string; init: RequestInit | undefined }[] = [];

type Answer =
  | LineupView
  | { id: string; token: string }
  | { error: string }
  | { status: string };

function answer(body: Answer, status = 200) {
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Response.json(body, { status });
  });
}

beforeEach(() => {
  calls.length = 0;
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the lineup from the browser", () => {
  it("reads the lineup without caching it", async () => {
    answer(VIEW);
    expect(await readLineup("posted night")).toEqual(VIEW);
    expect(calls[0]?.url).toBe("/api/events/posted%20night/lineup");
    expect(calls[0]?.init?.cache).toBe("no-store");
  });

  it("takes a spot and returns the token to give it back", async () => {
    answer({ id: "a1", token: "t".repeat(32) }, 201);
    const spot = await takeSpot("posted-night", "Dana", "github.com/d", "");
    expect(spot.id).toBe("a1");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      name: "Dana",
      link: "github.com/d",
      website: "",
    });
  });

  it("gives a spot back and moves the lineup", async () => {
    answer({ status: "released" });
    await giveSpotBack("posted-night", { id: "a1", token: "t" });
    expect(calls[0]?.init?.method).toBe("DELETE");
    answer({ ...VIEW, nowId: "a1", canHost: true });
    expect((await moveLineup("posted-night", { op: "next" })).nowId).toBe("a1");
    expect(calls[1]?.init?.method).toBe("PATCH");
  });

  it("says what the server said when it refuses, or a plain retry", async () => {
    answer({ error: "The lineup is full." }, 409);
    await expect(takeSpot("posted-night", "Dana", "", "")).rejects.toEqual(
      new LineupError("The lineup is full."),
    );
    vi.stubGlobal("fetch", async () => new Response("down", { status: 503 }));
    await expect(readLineup("posted-night")).rejects.toThrow(
      "That didn’t go through. Try again.",
    );
  });

  it("remembers this browser's spots and forgets a damaged record", () => {
    expect(heldSpots("posted-night")).toEqual([]);
    rememberSpots("posted-night", [{ id: "a1", token: "t" }]);
    expect(heldSpots("posted-night")).toEqual([{ id: "a1", token: "t" }]);
    window.localStorage.setItem("bp.lineup.posted-night", "{not json");
    expect(heldSpots("posted-night")).toEqual([]);
    window.localStorage.setItem("bp.lineup.posted-night", '[{"id":1}]');
    expect(heldSpots("posted-night")).toEqual([]);
  });
});
