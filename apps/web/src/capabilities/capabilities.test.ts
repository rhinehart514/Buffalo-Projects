// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { CAPABILITIES, openKernel } from "./all";
import { createFirestoreKeep } from "./firestoreKeep";
import { getCapability, postCapability } from "./http";

import { GET as askByName } from "../../app/api/capabilities/[name]/route";
import { GET as listCapabilities } from "../../app/api/capabilities/route";
import { GET as placesToSell } from "../../app/api/places-to-sell/route";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import { agentWith } from "@/test/capabilityMcp";
import { todayIso } from "@/time/buffaloDate";

const get = (name: string, query = "") =>
  getCapability(
    openKernel(),
    name,
    new Request(`https://example.com/api/capabilities/${name}?${query}`),
  );

/**
 * Questions any capability can be asked; the right answer may be "no". Never
 * one that would leave this machine to be answered.
 */
const ASKED: Readonly<Record<string, readonly Record<string, unknown>[]>> = {
  find_places_to_sell: [
    { query: "handmade", makes: "crafts", town: "Buffalo" },
    { placeId: "no-such-place" },
    { kind: "bakery" },
    { city: "Buffalo" },
  ],
  search_funding: [{ amount: 5000 }, { query: "food" }, { amount: "lots" }],
  check_funding_fit: [{ heading: "money" }, { heading: "sideways" }],
  find_funding_calls: [{ topic: "food" }, { closingBy: "soon" }],
  find_organizations: [{ query: "library", limit: 2 }, { cursor: "next" }],
  get_organization: [{ idOrSlug: "nobody-here" }, {}],
  look_up_city_records: [{}, { owner: "Doe" }],
  search_arts_awards: [{ county: "Kings" }],
  search_business_filings: [{ near: "Buffalo", limit: 2 }, { kind: "deed" }],
  check_project_address: [{}, { address: "" }],
  list_search_gaps: [{ kind: "x" }],
};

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
      const questions = ASKED[capability.name] ?? [];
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

  it("says plainly when there is no such thing", async () => {
    expect((await get("teleport")).status).toBe(404);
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
      askByName(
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
  const run = async (joined: object) =>
    (await openKernel().callByName("run_steps", joined)).output;

  it("joins two in one call and gives back only what was asked", async () => {
    // The example agents are shown is one that works.
    const shown = /Example: (\{.*\})\. `/u.exec(
      openKernel().get("run_steps")?.about ?? "",
    )?.[1];
    const { problems, answer } = await run(
      z.record(z.string(), z.unknown()).parse(JSON.parse(shown ?? "")),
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
