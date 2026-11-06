import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  collectPinpointJobsResult,
  type PinpointCollectorConfig,
} from "../pinpoint";
import { allowAllRobots } from "@/lib/http/robots";

const config: PinpointCollectorConfig = {
  siteUrl: "https://example.pinpointhq.com",
  organization: "Example",
};
const posting = {
  id: "100",
  title: "Cook",
  url: `${config.siteUrl}/en/postings/uuid`,
  job: { id: "200", requisition_id: "PIN-1" },
  location: { city: "Buffalo", province: "New York", postal_code: "14201" },
  compensation: "$20 / hour",
  compensation_visible: true,
  description: "Description",
  key_responsibilities: "Duties",
  skills_knowledge_expertise: "Skills",
  benefits: "Benefits",
};
function collect<T>(
  payload: T,
  overrides: Partial<PinpointCollectorConfig> = {},
) {
  return collectPinpointJobsResult(
    { ...config, ...overrides },
    {
      robots: allowAllRobots,
      retries: 0,
      fetcher: async (url) => {
        expect(url).toBe(`${config.siteUrl}/postings.json`);
        return {
          ok: true,
          status: 200,
          headers: {
            get: () => String(Buffer.byteLength(JSON.stringify(payload))),
          },
          text: async () => JSON.stringify(payload),
        };
      },
    },
  );
}
describe("Pinpoint public postings inventory", () => {
  it("maps source fields, all description sections and authoritative links", async () => {
    const result = await collect({ data: [posting] });
    expect(result.status).toBe("complete");
    expect(result.jobs[0]).toMatchObject({
      externalId: "100",
      pinpointPostingId: "100",
      pinpointJobId: "200",
      pinpointRequisitionId: "PIN-1",
      applicationUrl: posting.url,
      pay: "$20 / hour",
      postedAt: null,
      description: "Description\n\nDuties\n\nSkills\n\nBenefits",
      location: { city: "Buffalo", region: "New York" },
    });
  });
  it("preserves distinct postings of the same job at different locations", async () => {
    const result = await collect({
      data: [
        posting,
        {
          ...posting,
          id: "101",
          url: `${config.siteUrl}/en/postings/other`,
          location: { city: "Rochester", province: "New York" },
        },
        posting,
      ],
    });
    expect(result.jobs.map((job) => job.externalId)).toEqual(["100", "101"]);
    expect(result.status).toBe("complete");
  });
  it.each([false, undefined, null])(
    "does not expose salary when visibility is %s",
    async (visible) => {
      const result = await collect({
        data: [
          {
            ...posting,
            compensation_visible: visible,
            compensation_minimum: 20,
          },
        ],
      });
      expect(result.jobs[0]?.pay).toBeNull();
    },
  );
  it("accepts an explicitly empty complete inventory", async () => {
    expect(await collect({ data: [] })).toMatchObject({
      status: "complete",
      jobs: [],
      evidence: { sourceTotal: 0 },
    });
  });
  it.each([{}, [], { data: null }, { data: [], next: "cursor" }])(
    "fails invalid or paginated envelopes: %j",
    async (payload) => {
      expect(await collect(payload)).toMatchObject({
        status: "failed",
        partial: true,
        failures: [{ code: "invalid_response" }],
      });
    },
  );
  it("retains valid rows while reporting malformed rows as partial", async () => {
    expect(
      await collect({ data: [posting, { title: "missing identity" }, null] }),
    ).toMatchObject({
      status: "partial",
      jobs: [expect.objectContaining({ externalId: "100" })],
      failures: [expect.anything(), expect.anything()],
    });
  });
  it("does not claim completeness when bounded before out-of-scope rows", async () => {
    expect(
      await collect(
        { data: [posting, { ...posting, id: "101" }] },
        { maxJobs: 1 },
      ),
    ).toMatchObject({ status: "partial", truncated: true });
  });
  it("uses structured geography over a Buffalo title or conflicting location name", async () => {
    const result = await collect(
      {
        data: [
          {
            ...posting,
            title: "Field Service Technician - Buffalo, New York",
            location: {
              city: "Chicago",
              province: "Illinois",
              name: "Buffalo",
            },
          },
          {
            ...posting,
            id: "101",
            location: { city: "Buffalo", province: "Minnesota" },
          },
        ],
      },
      {
        listingInScope: (location) => /Buffalo, New York/.test(location ?? ""),
      },
    );
    expect(result).toMatchObject({
      status: "complete",
      jobs: [],
      evidence: { outOfScopeCount: 2 },
    });
  });
  it("marks conflicting duplicate IDs and unsafe outbound links incomplete", async () => {
    const result = await collect({
      data: [
        posting,
        { ...posting, title: "Different" },
        { ...posting, id: "102", url: "https://unrelated.example/job" },
      ],
    });
    expect(result.status).toBe("partial");
    expect(result.failures).toHaveLength(2);
  });
  it("reports HTTP failure without treating absence as closure", async () => {
    const result = await collectPinpointJobsResult(config, {
      robots: allowAllRobots,
      retries: 0,
      fetcher: async () => ({
        ok: false,
        status: 503,
        text: async () => "unavailable",
      }),
    });
    expect(result).toMatchObject({
      status: "failed",
      partial: true,
      jobs: [],
      failures: [{ code: "http", httpStatus: 503 }],
    });
  });
  it("reports invalid JSON and bounded responses", async () => {
    for (const [body, maxResponseBytes, code] of [
      ["{", 1000, "invalid_json"],
      [JSON.stringify({ data: [posting] }), 10, "response_too_large"],
    ] as const) {
      const result = await collectPinpointJobsResult(config, {
        robots: allowAllRobots,
        retries: 0,
        maxResponseBytes,
        fetcher: async () => ({
          ok: true,
          status: 200,
          headers: { get: () => String(Buffer.byteLength(body)) },
          text: async () => body,
        }),
      });
      expect(result.status).toBe("failed");
      expect(result.failures[0]?.code).toBe(code);
    }
  });
});
