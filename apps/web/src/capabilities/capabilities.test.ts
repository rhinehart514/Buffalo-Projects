// @vitest-environment node

import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { CAPABILITIES, openKernel } from "./all";
import { createFirestoreKeep } from "./firestoreKeep";
import { getCapability, liveResponse, postCapability } from "./http";
import { openApi } from "./openapi";

import { GET as placesToSell } from "../../app/api/places-to-sell/route";

import type { JsonObject } from "@/kernel/json";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { agentWith } from "@/test/capabilityMcp";
import { todayIso } from "@/time/buffaloDate";

const get = (name: string, query = "") =>
  getCapability(
    openKernel(),
    name,
    new Request(`https://example.com/api/capabilities/${name}?${query}`),
  );

/** Questions any capability can be asked; the right answer may be "no". */
const ASKED = new Map<string, readonly JsonObject[]>(
  Object.entries({
    find_places_to_sell: [
      { query: "handmade", makes: "crafts", town: "Buffalo" },
      { placeId: "no-such-place" },
      { kind: "bakery" },
      { city: "Buffalo" },
    ],
    search_funding: [{ amount: 5000 }, { query: "food" }, { amount: "lots" }],
    check_funding_fit: [{ heading: "money" }, { heading: "sideways" }],
  }),
);

describe("one answer, whoever asks", () => {
  it.each(
    CAPABILITIES.filter(({ effect, needs }) => effect === "reads" && !needs),
  )(
    "$name says the same to an agent, an app and a page",
    async (capability) => {
      const agent = await agentWith([capability], todayIso());
      for (const question of [{}, ...(ASKED.get(capability.name) ?? [])]) {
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
