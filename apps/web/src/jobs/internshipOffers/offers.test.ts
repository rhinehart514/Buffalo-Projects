import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  createOfferAdminHandlers,
  createOfferPublicListHandler,
  createOfferSubmitHandler,
} from "./http";
import {
  PublicInternshipOfferSchema,
  type InternshipOfferRecord,
  type OfferStatus,
} from "./schema";
import {
  createInternshipOfferStore,
  type InternshipOfferDatabase,
} from "./store";

const NOW = new Date("2026-10-22T12:00:00.000Z");

const input = {
  company: "Hidden Level",
  companySite: "https://hiddenlevel.com",
  contactName: "Sam Rivera",
  contactEmail: "sam@hiddenlevel.com",
  title: "Software Engineering Intern",
  area: "software-data",
  years: ["junior", "senior"],
  season: "summer",
  startYear: 2027,
  pay: "paid",
  payDetail: "$25/hour",
  workMode: "onsite",
  location: "Syracuse and Buffalo, NY",
  summary:
    "Build tools for our sensing platform alongside the engineering team for twelve weeks.",
  postingUrl: "https://hiddenlevel.com/careers/intern",
  applyBy: "2027-02-01",
  consent: true,
};

function memoryDatabase() {
  const rows = new Map<string, unknown>();
  let next = 0;
  const database: InternshipOfferDatabase = {
    add: async (record) => {
      next += 1;
      const id = `offer${next}`;
      rows.set(id, record);
      return id;
    },
    listByStatus: async (status) =>
      [...rows.entries()]
        .filter(
          ([, data]) =>
            z.object({ status: z.string() }).parse(data).status === status,
        )
        .map(([id, data]) => ({ id, data })),
    get: async (id) => (rows.has(id) ? { data: rows.get(id) } : null),
    decide: async (id, status, decidedAt) => {
      rows.set(id, {
        ...z.object({}).loose().parse(rows.get(id)),
        status,
        decidedAt,
      });
    },
  };
  return { rows, database };
}

function submitHandler(
  save: (record: InternshipOfferRecord) => Promise<string>,
) {
  return createOfferSubmitHandler({
    limit: async () => null,
    identify: () => "203.0.113.9",
    isTrustedOrigin: (request) =>
      request.headers.get("origin") === "https://buffaloprojects.com",
    save,
    salt: () => "salt",
    now: () => NOW,
  });
}

function post(body: string, origin = "https://buffaloprojects.com") {
  return new Request("https://buffaloprojects.com/api/internships/offers", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body,
  });
}

describe("internship offers", () => {
  it("stores a valid offer as pending with a hashed submitter", async () => {
    const saved: InternshipOfferRecord[] = [];
    const response = await submitHandler(async (record) => {
      saved.push(record);
      return "offer1";
    })(post(JSON.stringify(input)));

    expect(response.status).toBe(201);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      company: "Hidden Level",
      status: "pending",
      decidedAt: null,
      createdAt: NOW.toISOString(),
    });
    expect(saved[0]?.ipHash).not.toContain("203.0.113.9");
    expect(saved[0]).not.toHaveProperty("consent");
    expect(saved[0]).not.toHaveProperty("website");
  });

  it("rejects cross-site posts, missing consent, unknown keys and http links", async () => {
    const handler = submitHandler(async () => "never");
    expect(
      (await handler(post(JSON.stringify(input), "https://evil.example")))
        .status,
    ).toBe(403);
    for (const body of [
      { ...input, consent: false },
      { ...input, resume: "attached" },
      { ...input, companySite: "http://hiddenlevel.com" },
      { ...input, area: "astronomy" },
    ]) {
      expect((await handler(post(JSON.stringify(body)))).status).toBe(400);
    }
    expect((await handler(post("{"))).status).toBe(400);
    expect((await handler(post("x".repeat(9_000)))).status).toBe(413);
  });

  it("answers bots that fill the hidden field without storing anything", async () => {
    const saved: InternshipOfferRecord[] = [];
    const response = await submitHandler(async (record) => {
      saved.push(record);
      return "offer1";
    })(post(JSON.stringify({ ...input, website: "https://spam.example" })));
    expect(response.status).toBe(201);
    expect(saved).toHaveLength(0);
  });

  it("publishes only approved, still-open offers and never the contact", async () => {
    const { database } = memoryDatabase();
    const store = createInternshipOfferStore(database);
    const record = (
      overrides: Partial<InternshipOfferRecord>,
    ): InternshipOfferRecord => ({
      company: input.company,
      companySite: input.companySite,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      title: input.title,
      area: "software-data",
      years: ["junior"],
      season: "summer",
      startYear: 2027,
      pay: "paid",
      payDetail: null,
      workMode: "onsite",
      location: input.location,
      summary: input.summary,
      postingUrl: null,
      applyBy: null,
      status: "pending",
      createdAt: NOW.toISOString(),
      decidedAt: null,
      ipHash: "hash",
      ...overrides,
    });
    const pending = await store.save(record({ title: "Pending intern" }));
    const approved = await store.save(record({ title: "Approved intern" }));
    const closed = await store.save(
      record({ title: "Closed intern", applyBy: "2026-10-01" }),
    );
    expect(await store.decide(approved, "approved", NOW)).toBe(true);
    expect(await store.decide(closed, "approved", NOW)).toBe(true);
    expect(await store.decide("missing", "approved", NOW)).toBe(false);

    const offers = await store.listPublic(NOW);
    expect(offers.map((offer) => offer.title)).toEqual(["Approved intern"]);
    expect(JSON.stringify(offers)).not.toContain(input.contactEmail);
    expect((await store.list("pending")).map(({ id }) => id)).toEqual([
      pending,
    ]);

    const response = await createOfferPublicListHandler({
      listPublic: (now) => store.listPublic(now),
      now: () => NOW,
    })();
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const body = z
      .object({ offers: z.array(PublicInternshipOfferSchema.strict()) })
      .parse(await response.json());
    expect(body.offers).toHaveLength(1);
  });

  it("lets only admins read the queue and decide", async () => {
    const decided: Array<[string, OfferStatus]> = [];
    const handlers = (isAdmin: boolean) =>
      createOfferAdminHandlers({
        isAdmin: async () => isAdmin,
        list: async () => [],
        decide: async (id, status) => {
          decided.push([id, status]);
          return id === "offer1";
        },
        now: () => NOW,
      });
    const url = "https://buffaloprojects.com/api/admin/internship-offers";
    const decision = (body: { id: string; decision: string }) =>
      new Request(url, { method: "POST", body: JSON.stringify(body) });

    expect((await handlers(false).GET(new Request(url))).status).toBe(401);
    expect(
      (
        await handlers(false).POST(
          decision({ id: "offer1", decision: "approve" }),
        )
      ).status,
    ).toBe(401);
    expect(
      (await handlers(true).GET(new Request(`${url}?status=approved`))).status,
    ).toBe(200);
    expect(
      (
        await handlers(true).POST(
          decision({ id: "offer1", decision: "approve" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await handlers(true).POST(
          decision({ id: "missing", decision: "decline" }),
        )
      ).status,
    ).toBe(404);
    expect(
      (await handlers(true).POST(decision({ id: "a/b", decision: "approve" })))
        .status,
    ).toBe(400);
    expect(decided).toEqual([
      ["offer1", "approved"],
      ["missing", "declined"],
    ]);
  });
});
