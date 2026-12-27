// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as buffalo from "./buffalo/route";
import * as me from "./me/route";
import * as plan from "./plan/route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
  signInAs,
} from "@/test/adminNetworkFixture";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";
import * as rateLimit from "@/services/http/requestRateLimit";
import { empty, type State } from "@/whole/model/engine";

pinClockToJobsSnapshot();

const URL_ME = "http://localhost/api/whole/me";
const asPerson = { Authorization: "Bearer signed-in" };
const request = <T>(
  url: string,
  method = "GET",
  body?: T,
  headers: Record<string, string> = asPerson,
) =>
  new Request(url, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    ...(body && { body: JSON.stringify(body) }),
  });
const save = <T = State>(from: number, state?: T) =>
  me.PUT(request(URL_ME, "PUT", { from, state: state ?? empty() }));
const askPlan = <T>(body: T) =>
  plan.POST(request("http://localhost/api/whole/plan", "POST", body, {}));
const getBuffalo = (headers: Record<string, string> = {}) =>
  buffalo.GET(
    request("http://localhost/api/whole/buffalo", "GET", undefined, headers),
  );

let fixture: ReturnType<typeof installAdminNetworkFixture>;
beforeEach(() => {
  fixture = installAdminNetworkFixture("builder-1", "one@example.org");
  fixture.seed("builders/builder-2", {
    status: "active",
    email: "two@example.org",
  });
  vi.spyOn(rateLimit, "enforceApiRateLimit").mockResolvedValue({
    allowed: true,
  });
  vi.stubEnv("WHOLE_APP_OPEN", "builder-1");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the gate", () => {
  it("off, every route is a 404, signed in or not", async () => {
    vi.stubEnv("WHOLE_APP_OPEN", "");
    const answers = await Promise.all([
      me.GET(request(URL_ME)),
      me.GET(request(URL_ME, "GET", undefined, {})),
      save(0),
      me.PUT(request(URL_ME, "PUT", {}, {})),
      getBuffalo(),
      askPlan({ product: "sauce" }),
    ]);
    expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 404));
  });

  it("on for some, somebody else's list still answers 404 and nothing is kept", async () => {
    signInAs("builder-2", "two@example.org");
    expect((await me.GET(request(URL_ME))).status).toBe(404);
    expect((await save(0)).status).toBe(404);
    expect(
      fixture.values.get("builders/builder-2/whole/state"),
    ).toBeUndefined();
  });
});

describe("/api/whole/me", () => {
  it("needs a signed-in person, never an agent's key", async () => {
    expect((await me.GET(request(URL_ME, "GET", undefined, {}))).status).toBe(
      401,
    );
    expect(
      (
        await me.GET(
          request(URL_ME, "GET", undefined, { Authorization: "Bearer bpk_no" }),
        )
      ).status,
    ).toBe(401);
  });

  it("keeps a save, and refuses an older window's", async () => {
    expect(await (await save(0)).json()).toEqual({ revision: 1 });
    const late = await save(0);
    expect(late.status).toBe(409);
    const read = await me.GET(request(URL_ME));
    expect(read.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await read.json()).toEqual({
      state: empty(),
      revision: 1,
      projects: [],
    });
  });

  it("refuses a malformed or huge save and keeps what was there", async () => {
    await save(0);
    const huge = { ...empty(), log: [], extra: "x".repeat(300_000) };
    const answers = await Promise.all([
      save(1, { things: "none" }),
      save(1, huge),
      me.PUT(
        new Request(URL_ME, {
          method: "PUT",
          headers: { ...asPerson, "Content-Type": "application/json" },
          body: "{",
        }),
      ),
    ]);
    expect(answers.map(({ status }) => status)).toEqual([400, 400, 400]);
    expect((await (await me.GET(request(URL_ME))).json()).revision).toBe(1);
  });

  it("says it failed, not that they have nothing, when the list can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fixture.seed("builders/builder-1/whole/state", { json: "{", revision: 2 });
    expect((await me.GET(request(URL_ME))).status).toBe(503);
  });
});

describe("/api/whole/buffalo", () => {
  it("is kept by the browser alone, and not sent twice", async () => {
    const answer = await getBuffalo({ "Accept-Encoding": "br, gzip" });
    expect(answer.status).toBe(200);
    // Next zips it; an encoding set here would be dropped and the bytes not.
    expect(answer.headers.get("Content-Encoding")).toBeNull();
    expect(answer.headers.get("Cache-Control")).toBe("private, no-cache");
    expect(await answer.json()).toHaveProperty("jobs");
    const etag = answer.headers.get("ETag") ?? "";

    const same = await getBuffalo({ "If-None-Match": `"other", ${etag}` });
    expect(same.status).toBe(304);
    expect(await same.text()).toBe("");

    // A browser holding a copy still learns that the gate closed.
    vi.stubEnv("WHOLE_APP_OPEN", "");
    expect((await getBuffalo({ "If-None-Match": etag })).status).toBe(404);
  });
});

describe("/api/whole/plan", () => {
  it("answers a plan for today and refuses anything else", async () => {
    const answer = await askPlan({ product: "sauce" });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toHaveProperty("plan");
    expect((await askPlan({ product: "rockets" })).status).toBe(400);
    expect((await askPlan({ product: "sauce", x: 1 })).status).toBe(400);
    expect(
      (await askPlan({ product: "sauce", by: "x".repeat(70_000) })).status,
    ).toBe(400);
  });
});
