import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { APP_DATA, isAppData } from "./appData";
import {
  nameProject,
  openInBuffalo,
  readMine,
  saveMine,
  shareLines,
  startProject,
  stopSharing,
} from "./client";
import { empty, type Thing } from "./model/engine";
import type { BuffaloRows } from "@/intent/rows";

import * as tokens from "@/services/http/getIdToken";

const DAY = "2026-12-18";
const fetcher = vi.fn<typeof fetch>();
const answer = <T>(body: T, status = 200) =>
  fetcher.mockResolvedValueOnce(Response.json(body, { status }));
/** What the last request carried. */
const sent = () => {
  const [url, init] = fetcher.mock.lastCall ?? [];
  return {
    url: String(url),
    init,
    body: JSON.parse(String(init?.body ?? "null")),
    token: new Headers(init?.headers).get("Authorization"),
  };
};
const soap: Thing = {
  id: "t1",
  said: "I make soap & savon é",
  name: "Soap",
  icon: "Jar",
  track: "make",
  have: [],
  made: DAY,
};

beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal("fetch", fetcher);
  vi.spyOn(tokens, "getIdToken").mockResolvedValue("token-1");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("everything open", () => {
  const rows: BuffaloRows = {
    jobs: [
      [
        "Welder",
        "Shop",
        "Buffalo",
        ["$20", "an hour"],
        0,
        "",
        "",
        [],
        -1,
        [],
        "",
        "",
        "",
        "https://example.org/a",
        [],
        [],
        "/jobs/a",
        DAY,
        [],
      ],
    ],
    events: [],
    funding: [],
    places: [],
    marks: {},
    employers: { of: 1, bad: [] },
    read: DAY,
    today: DAY,
  };

  /** The app's own files answer; `open` is what the rows' route says. */
  const files = <T>(open: T, status = 200) =>
    fetcher.mockImplementation(async (url) => {
      const file = /\/data\/(\w+)$/u.exec(String(url))?.[1] ?? "";
      return isAppData(file)
        ? Response.json(APP_DATA[file])
        : Response.json(open, { status });
    });

  it("comes back ready to search", async () => {
    files(rows);
    const { d, today } = await openInBuffalo();
    expect(today).toBe(DAY);
    expect(d.ix.job.ids).toEqual(["a"]);
    expect(d.rules.length).toBeGreaterThan(0);
    expect(d.openings.length).toBeGreaterThan(0);
  });

  it("fails with its status, and on rows of another shape", async () => {
    files({ error: "Not found" }, 404);
    await expect(openInBuffalo()).rejects.toMatchObject({ status: 404 });
    files({ ...rows, jobs: [["Welder"]] });
    await expect(openInBuffalo()).rejects.toThrow();
  });
});

describe("what they kept", () => {
  it("is read and saved as them, and checked", async () => {
    answer({ state: null, revision: 0, projects: [] });
    expect(await readMine()).toEqual({
      state: null,
      revision: 0,
      projects: [],
    });
    expect(sent()).toMatchObject({
      url: "/api/whole/me",
      token: "Bearer token-1",
    });
    answer({ state: { things: 1 }, revision: 0, projects: [] });
    await expect(readMine()).rejects.toThrow();
    answer({ revision: 4 });
    expect(await saveMine(3, empty())).toEqual({ revision: 4 });
    expect(sent().body).toEqual({ from: 3, state: empty() });
    expect(sent().init?.keepalive).toBe(false);
  });

  it("outlives the page only when it is small enough to", async () => {
    answer({ revision: 1 });
    await saveMine(0, empty(), true);
    expect(sent().init?.keepalive).toBe(true);
    answer({ revision: 1 });
    await saveMine(0, { ...empty(), saw: "é".repeat(31_000) }, true);
    expect(sent().init?.keepalive).toBe(false);
  });

  it("says when somebody else saved first, and when nobody is signed in", async () => {
    answer({ error: "Something changed" }, 409);
    await expect(saveMine(1, empty())).rejects.toMatchObject({ status: 409 });
    vi.spyOn(tokens, "getIdToken").mockResolvedValue(null);
    await expect(readMine()).rejects.toMatchObject({ status: 401 });
  });
});

describe("its project", () => {
  const started = (name = "Soap") => ({
    project: { id: "p1", name, line: "" },
    started: true,
    sources: [],
  });

  it("is asked for by the day and the words, never the place in the list", async () => {
    answer(started());
    expect(await startProject(soap)).toEqual({
      id: "p1",
      name: "Soap",
      started: true,
    });
    const first = sent().body;
    expect(first).toEqual({
      clientId: "whole-2026-12-18-i-make-soap-savon-é",
      name: "Soap",
      line: soap.said,
    });
    answer(started());
    await startProject({ ...soap, id: "t9", name: "Suds" });
    expect(sent().body.clientId).toBe(first.clientId);
    answer(started());
    await startProject(soap, 1);
    expect(sent().body.clientId).toBe(`${first.clientId}-1`);
  });

  it("always has a name that fits", async () => {
    answer(started());
    await startProject({ ...soap, name: "  " });
    expect(sent().body.name).toBe(soap.said);
    answer(started());
    await startProject({
      ...soap,
      name: "n".repeat(300),
      said: "s".repeat(900),
    });
    expect(sent().body.name).toHaveLength(80);
    expect(sent().body.line).toHaveLength(200);
    expect(sent().body.clientId.length).toBeLessThanOrEqual(200);
  });

  it("takes a new name, a link and its end", async () => {
    answer({ project: { id: "p1", name: "Suds", revision: 3 } });
    expect(await nameProject("p1", "Suds", 2)).toEqual({
      name: "Suds",
      revision: 3,
    });
    expect(sent().body).toEqual({ expectedRevision: 2, name: "Suds" });
    answer({ note: { token: "k", link: "https://example.org/s/k" } });
    expect(await shareLines("p1", "Shipped", "2026-12-25")).toEqual({
      url: "https://example.org/s/k",
      token: "k",
    });
    expect(sent().body).toEqual({ text: "Shipped", endsOn: "2026-12-25" });
    answer({ off: true });
    await stopSharing("p1", "a/b");
    expect(sent()).toMatchObject({
      url: "/api/projects/p1/shared-notes?token=a%2Fb",
      init: { method: "DELETE" },
    });
  });
});
