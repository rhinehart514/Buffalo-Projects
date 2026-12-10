// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { presenceRequest } from "./auth";
import * as presence from "./route";
import * as calendar from "./calendar/route";
import { GET as calendarFeed } from "./calendar/[token]/route";
import { GET as eventPresence } from "./events/[eventId]/route";

import { PresenceError } from "@/presence/store";
import { presenceId } from "@/presence/model";
import { adminDb } from "@/services/firebaseAdmin";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
const uid = "presence-owner";
function request(
  path = "/api/presence",
  method = "GET",
  body?: string,
  authenticated = true,
) {
  return new Request(`https://example.org${path}`, {
    method,
    headers: authenticated
      ? {
          Authorization: "Bearer test-owner",
          "content-type": "application/json",
        }
      : {},
    body,
  });
}
function mark(owner: string, visible: boolean) {
  return {
    uid: owner,
    eventId: "build-night",
    date: "2026-11-10",
    eventName: "Build night",
    eventPath: "/events/build-night",
    host: "Independent host",
    venue: "Buffalo",
    projectRepo: null,
    projectTitle: null,
    projectUrl: null,
    visible,
    createdAt: "2026-11-01T12:00:00Z",
    updatedAt: "2026-11-01T12:00:00Z",
  };
}
beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  fixture = installAdminNetworkFixture(uid, "owner@example.org");
  for (const key of ["batch", "getAll"] as const) {
    Object.defineProperty(adminDb, key, {
      configurable: true,
      value: fixture.db[key].bind(fixture.db),
    });
  }
});
afterEach(() => {
  restoreAdminNetworkFixture();
  for (const key of ["batch", "getAll"]) {
    Reflect.deleteProperty(adminDb, key);
  }
  vi.unstubAllEnvs();
});

describe("presence route authority", () => {
  it("rejects anonymous requests on every private read and write", async () => {
    for (const [handler, method, path] of [
      [presence.GET, "GET", "/api/presence"],
      [presence.POST, "POST", "/api/presence"],
      [presence.DELETE, "DELETE", "/api/presence"],
      [calendar.GET, "GET", "/api/presence/calendar"],
      [calendar.POST, "POST", "/api/presence/calendar"],
    ] as const) {
      const response = await handler(request(path, method, undefined, false));
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        error: "Sign in to say you're going.",
      });
    }
  });
  it("returns only the owner's marks and deletes only their chosen record", async () => {
    for (const owner of [uid, "stranger"]) {
      fixture.seed(
        `presenceMarks/${presenceId(owner, "build-night", "2026-11-10")}`,
        mark(owner, false),
      );
    }
    const response = await presence.GET(request());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect([...body.upcoming, ...body.past]).toEqual([mark(uid, false)]);
    const removed = await presence.DELETE(
      request("/api/presence?eventId=build-night&date=2026-11-10", "DELETE"),
    );
    expect(await removed.json()).toEqual({ ok: true });
    expect(
      fixture.values.has(
        `presenceMarks/${presenceId(uid, "build-night", "2026-11-10")}`,
      ),
    ).toBe(false);
    expect(
      fixture.values.get(
        `presenceMarks/${presenceId("stranger", "build-night", "2026-11-10")}`,
      ),
    ).toEqual(mark("stranger", false));
  });
  it("rejects malformed writes and unknown events without saving marks", async () => {
    for (const body of [
      "{",
      "{}",
      JSON.stringify({
        eventId: "not-listed-event",
        date: "2026-11-10",
        visible: false,
      }),
    ]) {
      const response = await presence.POST(
        request("/api/presence", "POST", body),
      );
      expect(response.status).toBe(
        body.includes("not-listed-event") ? 404 : 400,
      );
    }
    expect(
      (await presence.DELETE(request("/api/presence", "DELETE"))).status,
    ).toBe(400);
    expect(
      [...fixture.values.keys()].filter((key) =>
        key.startsWith("presenceMarks/"),
      ),
    ).toEqual([]);
  });
  it("maps domain, syntax, validation and unexpected errors into bounded responses", async () => {
    for (const [error, status, message] of [
      [new PresenceError("Not yours", 403), 403, "Not yours"],
      [new SyntaxError("private payload"), 400, "That request isn't readable."],
      [
        new z.ZodError([{ code: "custom", path: [], message: "invalid" }]),
        400,
        "That request isn't readable.",
      ],
      [
        new Error("private backend detail"),
        500,
        "That didn't save. Try again.",
      ],
    ] as const) {
      const response = await presenceRequest(request(), async () => {
        throw error;
      });
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error: message });
    }
  });
  it("rotates private calendar links and revokes old subscribers", async () => {
    fixture.seed(
      `presenceMarks/${presenceId(uid, "build-night", "2026-11-10")}`,
      mark(uid, false),
    );
    const first = await (
      await calendar.GET(request("/api/presence/calendar"))
    ).json();
    expect(first.webcal).toBe(first.url.replace("https:", "webcal:"));
    expect(new URL(first.google).searchParams.get("cid")).toBe(first.webcal);
    const token = first.url.split("/").at(-1);
    const feed = await calendarFeed(request(), {
      params: Promise.resolve({ token: `${token}.ics` }),
    });
    expect(feed.status).toBe(200);
    expect(feed.headers.get("content-type")).toBe(
      "text/calendar; charset=utf-8",
    );
    expect(feed.headers.get("cache-control")).toBe("private, max-age=900");
    expect(await feed.text()).toContain("Build night");
    expect(await (await calendar.GET(request())).json()).toEqual(first);
    const rotated = await (
      await calendar.POST(request("/api/presence/calendar", "POST"))
    ).json();
    expect(rotated.url).not.toBe(first.url);
    expect(
      (await calendarFeed(request(), { params: Promise.resolve({ token }) }))
        .status,
    ).toBe(404);
    expect(
      (
        await calendarFeed(request(), {
          params: Promise.resolve({ token: "invalid" }),
        })
      ).status,
    ).toBe(404);
  });
  it("names nobody while builder pages are closed, and only public, opted-in builders once open", async () => {
    const people = async () => {
      const response = await eventPresence(
        request("/api/presence/events/build-night?date=2026-11-10"),
        { params: Promise.resolve({ eventId: "build-night" }) },
      );
      expect(response.status).toBe(200);
      // SAFETY: the route answers EventPresence JSON; the assertions check it.
      return (await response.json()) as { going: number; people: unknown[] };
    };
    for (const [id, privacy] of [
      ["public-person", "public"],
      ["link-person", "link"],
      ["private-person", "private"],
    ] as const) {
      fixture.seed(`presenceMarks/${id}`, mark(id, true));
      fixture.seed(`builders/${id}`, {
        name: `Name ${id}`,
        handle: id,
        privacy,
      });
    }
    fixture.seed("presenceMarks/quiet", mark("quiet-person", false));
    fixture.seed("builders/quiet-person", {
      name: "Quiet Person",
      handle: "quiet-person",
      privacy: "public",
    });

    vi.stubEnv("PUBLIC_PROFILES_OPEN", "");
    expect(await people()).toMatchObject({ going: 4, people: [] });

    vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
    const open = await people();
    expect(open.going).toBe(4);
    expect(open.people).toEqual([
      {
        name: "Name public-person",
        handle: null,
        avatarUrl: null,
        project: null,
      },
    ]);
  });
  it("leaves a new mark counted only unless the person ticks the box", async () => {
    const { presenceInputSchema } = await import("@/presence/model");
    expect(
      presenceInputSchema.parse({ eventId: "build-night", date: "2026-11-10" })
        .visible,
    ).toBe(false);
  });
  it("stops serving the calendar feed once the account is deleting or deleted", async () => {
    fixture.seed(
      `presenceMarks/${presenceId(uid, "build-night", "2026-11-10")}`,
      mark(uid, false),
    );
    const link = await (
      await calendar.GET(request("/api/presence/calendar"))
    ).json();
    const token = link.url.split("/").at(-1);
    const feed = () =>
      calendarFeed(request(), { params: Promise.resolve({ token }) });
    for (const status of ["deleting", "deleted", "suspended"]) {
      fixture.seed(`builders/${uid}`, { name: "Owner", status });
      expect((await feed()).status).toBe(404);
    }
    fixture.seed(`builders/${uid}`, { name: "Owner", status: "active" });
    expect((await feed()).status).toBe(200);
  });
  it("counts private attendees without publishing their names", async () => {
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
    fixture.seed("presenceMarks/hidden", mark(uid, false));
    const shown = "shown-person";
    fixture.seed("presenceMarks/shown", mark(shown, true));
    fixture.seed(`builders/${shown}`, {
      name: "Visible Person",
      handle: "private-handle",
      email: "private@example.org",
      privacy: "public",
    });
    const response = await eventPresence(
      request("/api/presence/events/build-night?date=2026-11-10"),
      { params: Promise.resolve({ eventId: "build-night" }) },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(await response.json()).toEqual({
      eventId: "build-night",
      date: "2026-11-10",
      going: 2,
      people: [
        {
          name: "Visible Person",
          handle: null,
          avatarUrl: null,
          project: null,
        },
      ],
    });
    const invalid = await eventPresence(request(), {
      params: Promise.resolve({ eventId: "build-night" }),
    });
    expect(invalid.status).toBe(400);
    fixture.seed("presenceMarks/broken", { eventId: "build-night" });
    const broken = await eventPresence(
      request("/api/presence/events/build-night?date=2026-11-10"),
      { params: Promise.resolve({ eventId: "build-night" }) },
    );
    expect(broken.status).toBe(500);
    expect(await broken.json()).toEqual({
      error: "Couldn't read who's going.",
    });
  });
});
