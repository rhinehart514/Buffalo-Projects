// @vitest-environment node

import "@/test/pinJobsSnapshotClock";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { CAPABILITIES, openKernel } from "./all";
import { createFirestoreKeep } from "./firestoreKeep";
import { getCapability, liveResponse, postCapability } from "./http";
import { openApi } from "./openapi";

import * as named from "../../app/api/capabilities/[name]/route";
import { GET as eventsOverHttp } from "../../app/api/events/route";
import { GET as listCapabilities } from "../../app/api/capabilities/route";
import { GET as placesToSell } from "../../app/api/places-to-sell/route";

import { PUBLIC_MCP_TOOLS } from "@/adapters/mcp/serverCard";
import type { JsonObject } from "@/kernel/json";
import { searchAgentEvents } from "@/events/agentEvents";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { agentWith } from "@/test/capabilityMcp";
import { todayIso } from "@/time/buffaloDate";

const get = (name: string, query = "") =>
  getCapability(
    openKernel(),
    name,
    new Request(`https://example.com/api/capabilities/${name}?${query}`),
  );

const A_JOB = PUBLISHED_JOBS_SNAPSHOT.jobs[0]?.id ?? "";
const AN_EVENT =
  (await searchAgentEvents({ limit: 1, offset: 0 })).events[0]?.id ?? "";

/**
 * Questions any capability can be asked; the right answer may be "no". Never
 * one that would leave this machine to be answered.
 */
const ASKED = new Map<string, readonly JsonObject[]>(
  Object.entries({
    find_places_to_sell: [
      { query: "handmade", makes: "crafts", town: "Buffalo" },
      { placeId: "no-such-place" },
      { kind: "bakery" },
      { city: "Buffalo" },
    ],
    find_training: [
      { query: "welding" },
      { kind: "apprenticeship", status: "open" },
      { trade: "welder" },
    ],
    search_funding: [{ amount: 5000 }, { query: "food" }, { amount: "lots" }],
    check_funding_fit: [{ heading: "money" }, { heading: "sideways" }],
    search_jobs: [
      { query: "nurse", limit: 2 },
      { workMode: "remote", minPay: 900_000_000 },
      { cursor: "junk" },
      { resume: "me" },
    ],
    get_job: [{ id: A_JOB }, { id: "no-such-job" }],
    list_job_sources: [{ limit: 2, detail: "full" }, { cursor: "junk" }],
    get_jobs_report: [{ report: "coverage" }, { edition: "2020-01" }],
    get_pay_by_role: [{ role: "registered nurses" }, { role: "astronaut" }],
    get_industry_employment: [{ industry: "62", county: "Erie" }],
    search_events: [
      { query: "library", limit: 2 },
      { topic: ["tech"], limit: 2 },
      { from: "2026-12-20", to: "2026-12-01" },
    ],
    get_event: [{ id: AN_EVENT }, { id: "no-such-event" }],
    list_event_sources: [{ limit: 2, detail: "full" }, { cursor: "junk" }],
    find_funding_calls: [{ topic: "food" }, { closingBy: "soon" }],
    find_organizations: [{ query: "library", limit: 2 }, { cursor: "next" }],
    get_organization: [{ idOrSlug: "nobody-here" }, {}],
    look_up_city_records: [{}, { owner: "Doe" }],
    search_arts_awards: [{ county: "Kings" }],
    search_business_filings: [{ near: "Buffalo", limit: 2 }, { kind: "deed" }],
    check_project_address: [{}, { address: "" }],
    list_search_gaps: [{ kind: "x" }],
    understand_request: [
      { request: "nursing job, no nights" },
      { request: "how do I get a food truck permit" },
      { request: "" },
    ],
  }),
);

describe("one answer, whoever asks", () => {
  // Every gate open, so what waits behind one is held to this too.
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const gate of ["PUBLIC_RECORDS_NAMED_OPEN", "SEARCH_GAPS_OPEN"]) {
      vi.stubEnv(gate, "1");
    }
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each(
    CAPABILITIES.filter(({ effect, needs }) => effect === "reads" && !needs),
  )(
    "$name says the same to an agent, an app and a page",
    async (capability) => {
      const agent = await agentWith([capability], todayIso());
      const questions = ASKED.get(capability.name) ?? [];
      // With nothing asked, one that reads an outside server would go read it.
      for (const question of capability.outside
        ? questions
        : [{}, ...questions]) {
        const told = await agent.callTool({
          name: capability.name,
          arguments: question,
        });
        const app = await postCapability(
          openKernel(),
          capability.name,
          new Request("https://example.com", {
            method: "POST",
            body: JSON.stringify(question),
          }),
        );
        const page = await openKernel()
          .callByName(capability.name, question)
          .catch(() => null);
        expect(app.ok, JSON.stringify(question)).toBe(!told.isError);
        expect(page !== null).toBe(app.ok);
        if (page) {
          const plain = JSON.parse(JSON.stringify(page.output));
          expect(told.structuredContent).toEqual(plain);
          expect(await app.json()).toEqual(plain);
        }
      }
      await agent.close();
    },
  );
});

describe("asking over the web", () => {
  it("keeps the old address answering, with its short name for words", async () => {
    const old = await placesToSell(
      new Request("https://example.com/api/places-to-sell?q=candles&limit=3"),
    );
    expect(old.headers.get("cache-control")).toContain("public");
    expect(await old.json()).toEqual(
      await (await get("find_places_to_sell", "query=candles&limit=3")).json(),
    );
    const wrong = await placesToSell(
      new Request("https://example.com/api/places-to-sell?city=Buffalo"),
    );
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toEqual({ error: "Unknown parameter: city" });
  });

  it("takes a list of set choices between commas or said again", async () => {
    const both = await (
      await get("search_events", "topic=tech,startups&limit=4")
    ).json();
    expect(both).toEqual(
      (
        await openKernel().callByName("search_events", {
          topic: ["tech", "startups"],
          limit: 4,
        })
      ).output,
    );
    for (const same of [
      "topic=tech&topic=startups",
      "topic=tech,,%20startups",
    ]) {
      expect(
        await (await get("search_events", `${same}&limit=4`)).json(),
      ).toEqual(both);
    }
    expect(await (await get("search_events", "topic=&limit=4")).json()).toEqual(
      await (await get("search_events", "limit=4")).json(),
    );
    expect((await get("search_events", "topic=bogus")).status).toBe(400);
  });

  it("goes by the short name when both are said, in either order", async () => {
    const asks = (query: string) =>
      eventsOverHttp(new Request(`https://example.com/api/events?${query}`));
    const short = await (await asks("q=library&limit=2")).json();
    for (const query of ["q=library&query=robot", "query=robot&q=library"]) {
      expect(await (await asks(`${query}&limit=2`)).json()).toEqual(short);
    }
  });

  it("never changes anything over GET, or for a page on somebody else's site", async () => {
    const report = { jobId: A_JOB, reason: "closed" };
    const link = await get(
      "report_job_issue",
      new URLSearchParams(report).toString(),
    );
    expect(link.status).toBe(403);
    expect(link.headers.get("cache-control")).toContain("no-store");
    const elsewhere = await named.POST(
      new Request("https://buffaloprojects.com/api/capabilities/x", {
        method: "POST",
        headers: { Origin: "https://elsewhere.example" },
        body: JSON.stringify(report),
      }),
      { params: Promise.resolve({ name: "report_job_issue" }) },
    );
    expect(elsewhere.status).toBe(403);
  });

  it("says plainly when there is no such thing", async () => {
    expect((await get("teleport")).status).toBe(404);
  });
});

describe("the description other tools read", () => {
  it("has every capability, each reference landing inside its own part", () => {
    const said = openApi(CAPABILITIES, "https://example.com");
    const paths = z
      .record(
        z.string(),
        z.object({ post: z.object({ operationId: z.string() }) }),
      )
      .parse(said["paths"]);
    expect(Object.values(paths).map(({ post }) => post.operationId)).toEqual(
      CAPABILITIES.map(({ name }) => name),
    );
    for (const [path, { post }] of Object.entries(paths)) {
      expect(path).toBe(`/api/capabilities/${post.operationId}`);
    }
    const text = JSON.stringify(said);
    const refs = [...text.matchAll(/"\$ref":"([^"]*)"/g)].map(([, to]) => to);
    expect(refs.filter((to) => !to?.startsWith("#"))).toEqual([]);
  });
});

describe("what is read from somebody else's server", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("leaves out who asked to stay out, and is never cached", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      Response.json(
        url.includes("/api/views/")
          ? {}
          : ["Floe", "Elm Dance Company"].map((grantee) => ({
              grant_year: "2025",
              grantee,
              county: "Erie",
              grant_amount: "10",
            })),
      ),
    );
    const answer = await get("search_arts_awards");
    expect(answer.headers.get("cache-control")).toContain("no-store");
    expect(await answer.json()).toMatchObject({
      total: 1,
      awards: [{ grantee: "Elm Dance Company" }],
    });
  });

  it("has the records routes' small budget at its own address too", async () => {
    const ask = () =>
      named.GET(
        new Request("https://example.com/api/capabilities/x?county=Kings"),
        { params: Promise.resolve({ name: "search_arts_awards" }) },
      );
    const statuses: number[] = [];
    for (let asked = 0; asked < 31; asked += 1) {
      statuses.push((await ask()).status);
    }
    expect(statuses.slice(0, 30)).toEqual(Array(30).fill(400));
    expect(statuses[30]).toBe(429);
  });

  it("spends that budget, and is never cached, inside another too", async () => {
    const beforeOutside = vi.fn(() => Promise.resolve());
    vi.stubGlobal("fetch", async () => Response.json([]));
    const steps = { arts: { use: "search_arts_awards", with: {} } };
    const wanted = { awards: "$arts.awards" };
    const answer = await getCapability(
      openKernel({ beforeOutside }),
      "run_steps",
      new Request(
        `https://example.com/x?${new URLSearchParams({ steps: JSON.stringify(steps), answer: JSON.stringify(wanted) })}`,
      ),
    );
    expect(answer.status).toBe(200);
    expect(beforeOutside).toHaveBeenCalledOnce();
    expect(answer.headers.get("cache-control")).toContain("no-store");
  });
});

it("is what every public tool is, but for two written before it", () => {
  const names = new Set(CAPABILITIES.map(({ name }) => name));
  // This list only gets shorter: write a new tool as a capability instead.
  expect(PUBLIC_MCP_TOOLS.filter((name) => !names.has(name))).toEqual([
    "find_what_matters",
    "show_buffalo_opportunities",
  ]);
});

it("describes every open one in full, for whoever is choosing", async () => {
  const { capabilities } = z
    .object({ capabilities: z.array(z.object({ name: z.string() })) })
    .parse(await listCapabilities().json());
  expect(capabilities.map(({ name }) => name)).toEqual(
    openKernel()
      .list()
      .map(({ name }) => name),
  );
});

describe("what is behind a gate, over the web", () => {
  afterEach(() => vi.unstubAllEnvs());
  const share = { url: "http://example.org", kind: "event" };
  const post = () =>
    postCapability(
      openKernel(),
      "share_find",
      new Request("https://example.com", {
        method: "POST",
        body: JSON.stringify(share),
      }),
    );

  it("is not found while it is shut", async () => {
    vi.stubEnv("BUFFALO_FINDS_ENABLED", "");
    vi.stubEnv("SEARCH_GAPS_OPEN", "");
    vi.stubEnv("PUBLIC_RECORDS_NAMED_OPEN", "");
    expect((await post()).status).toBe(404);
    for (const name of ["list_search_gaps", "search_business_filings"]) {
      expect((await get(name)).status, name).toBe(404);
    }
    const names = openKernel()
      .list()
      .map(({ name }) => name);
    expect(names).not.toContain("share_find");
    expect(names).toContain("find_organizations");
  });

  it("never shares a page from an address someone merely opened", async () => {
    vi.stubEnv("BUFFALO_FINDS_ENABLED", "1");
    const opened = await get(
      "share_find",
      new URLSearchParams(share).toString(),
    );
    expect(opened.status).toBe(403);
    expect(await opened.json()).toEqual({
      error: "share_find changes something: use POST.",
    });
  });
});

describe("run_steps", () => {
  const run = async (joined: JsonObject) =>
    (await openKernel().callByName("run_steps", joined)).output;

  it("joins two in one call and gives back only what was asked", async () => {
    // The example agents are shown is one that works.
    const shown = /Example: (\{.*\})\. `/u.exec(
      openKernel().get("run_steps")?.about ?? "",
    )?.[1];
    const { problems, answer } = await run(
      z.record(z.string(), z.json()).parse(JSON.parse(shown ?? "")),
    );
    expect(problems).toEqual([]);
    expect(
      Object.keys(z.record(z.string(), z.unknown()).parse(answer)),
    ).toEqual(["places", "money"]);
  });

  it("can't be a step in itself", async () => {
    const { problems } = await run({
      steps: { again: { use: "run_steps" } },
      answer: { again: "$again" },
    });
    expect(problems[0]).toContain("no run_steps");
  });
});

describe("what every server remembers together", () => {
  let fixture: ReturnType<typeof createFirestoreFixture>;
  let at = Date.parse("2026-12-27T12:00:00Z");
  const keep = () =>
    createFirestoreKeep(
      () => fixture.db,
      () => at,
    );
  beforeEach(() => {
    fixture = createFirestoreFixture();
    at = Date.parse("2026-12-27T12:00:00Z");
  });

  it("is there for another server, and gone a week after it last changed", async () => {
    await keep().change("a/b", () => "1");
    const after = await keep().change("a/b", (value) => `${value}2`);
    expect(after).toEqual({ version: 2, value: "12" });
    expect(await keep().read("a/b")).toEqual(after);
    at += 7 * 24 * 60 * 60 * 1000;
    expect(await keep().read("a/b")).toBeNull();
    expect((await keep().change("a/b", (value) => value ?? "new")).value).toBe(
      "new",
    );
  });

  it("holds only so much in one place", async () => {
    await expect(
      keep().change("a/b", () => "x".repeat(64_001)),
    ).rejects.toThrow("more than can be kept");
  });
});

describe("watching", () => {
  const watched = (
    watch: Parameters<typeof liveResponse>[2] = () => () => undefined,
  ) =>
    liveResponse(
      new Request("https://buffaloprojects.com/api/capabilities/x?live"),
      () => Promise.resolve({ at: 1 }),
      watch,
    );

  it("ends when it can no longer tell, so the page comes back", async () => {
    let lose: () => void = () => undefined;
    const response = watched((_, lost) => {
      lose = lost;
      return () => undefined;
    });
    const reader = response.body!.getReader();
    await reader.read();
    lose();
    expect((await reader.read()).done).toBe(true);
  });

  it("never takes every request a server can hold, and frees each place", async () => {
    const open = Array.from({ length: 30 }, () => watched());
    expect(() => watched()).toThrow("Too many are watching");
    await Promise.all(open.map(({ body }) => body?.cancel()));
    await watched().body?.cancel();
  });
});

describe("a job search in plain words", () => {
  const search = async (query: string) =>
    z
      .object({
        interpreted: z.object({ filters: z.record(z.string(), z.json()) }),
        jobs: z.array(z.object({ title: z.string().nullable() })),
      })
      .parse(
        (await openKernel().callByName("search_jobs", { query, limit: 20 }))
          .output,
      );

  it.each([
    ["nurse, no nights", { words: "nurse", withoutShifts: ["night"] }],
    [
      "cant work weekends, nurse",
      { words: "nurse", withoutShifts: ["weekend"] },
    ],
    ["2nd shift nurse", { words: "nurse", shift: "evening" }],
    ["nursing on second shift", { words: "nursing", shift: "evening" }],
    ["evening shift nurse", { words: "nurse", shift: "evening" }],
    ["forklift Tonawanda", { words: "forklift", location: "Tonawanda" }],
    ["nurse North Tonawanda", { words: "nurse", location: "North Tonawanda" }],
  ])("%s", async (query, filters) => {
    expect((await search(query)).interpreted.filters).toEqual(filters);
  });

  it.each([
    ["nurse jobs posted in the last 7 days", 7],
    ["nurse, past two weeks", 14],
    ["new nurse jobs this week", 7],
    ["nurse last 3 days", 3],
    ["nurse from the past month", 30],
  ])("%s", async (query, days) => {
    const { filters } = (await search(query)).interpreted;
    const since = Date.parse(z.string().parse(filters["newSince"]));
    expect(Math.round((Date.now() - since) / 86_400_000)).toBe(days);
    expect(filters["words"]).toBe("nurse");
  });

  it("never offers somebody nights they said they can't work", async () => {
    const { jobs } = await search("nurse, no nights");
    expect(jobs.length).toBeGreaterThan(0);
    expect(jobs.filter(({ title }) => /night/iu.test(title ?? ""))).toEqual([]);
  });

  it.each(["zookeeper", "basket weaver", "second shift machinist"])(
    "%s: says there is none, instead of offering every job",
    async (query) => {
      expect((await search(query)).jobs).toEqual([]);
    },
  );
});
