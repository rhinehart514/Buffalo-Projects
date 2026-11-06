import "@/lib/http/testRobots";

import { describe, it, expect } from "vitest";
import { collectOracleJobsResult } from "../oracle";
import { allowAllRobots } from "@/lib/http/robots";
const config = {
  host: "example.fa.us2.oraclecloud.com",
  siteNumber: "CX_1",
  selectedLocationsFacet: "123",
  pageSize: 2,
  fetchDetails: false,
};
const row = (Id: string, PrimaryLocation = "Buffalo, NY, United States") => ({
  Id,
  Title: "Engineer",
  PrimaryLocation,
});
function fixture(pages: unknown[]) {
  const urls: string[] = [];
  return {
    urls,
    options: {
      robots: allowAllRobots,
      retries: 0,
      fetcher: async (url: string) => {
        urls.push(url);
        const data = pages.shift();
        if (data instanceof Error) {
          throw data;
        }
        return {
          ok: true,
          status: 200,
          headers: {
            get: (name: string) =>
              name.toLowerCase() === "content-length"
                ? String(Buffer.byteLength(JSON.stringify(data)))
                : null,
          },
          text: async () => JSON.stringify(data),
        };
      },
    },
  };
}
const page = (total: number, rows: unknown[]) => ({
  items: [{ TotalJobsCount: total, requisitionList: rows }],
});
describe("Oracle candidate collector", () => {
  it("walks exact pagination boundary without an extra request and keeps stable IDs", async () => {
    const f = fixture([
      page(4, [row("001"), row("002")]),
      page(4, [row("003"), row("004")]),
    ]);
    const r = await collectOracleJobsResult(config, f.options);
    expect(r.status).toBe("complete");
    expect(r.jobs.map((j) => j.externalId)).toEqual([
      "001",
      "002",
      "003",
      "004",
    ]);
    expect(f.urls).toHaveLength(2);
    expect(decodeURIComponent(f.urls[1])).toContain("offset=2");
    expect(r.jobs[0].applicationUrl).toContain("/job/001");
  });
  it("requires NY and recognizes rural WNY and secondary locations", async () => {
    const f = fixture([
      page(4, [
        row("1", "Buffalo, MN, United States"),
        row("2", "Jamestown, NY, United States"),
        row("3", "Albany, NY, United States"),
        {
          ...row("4", "Albany, NY, United States"),
          secondaryLocations: [{ Name: "Olean, NY, United States" }],
        },
      ]),
    ]);
    const r = await collectOracleJobsResult(
      { ...config, pageSize: 4 },
      f.options,
    );
    expect(r.jobs.map((j) => j.externalId)).toEqual(["2", "4"]);
    expect(r.evidence?.outOfScopeCount).toBe(2);
  });
  it("reports page budget exhaustion instead of silently truncating", async () => {
    const f = fixture([page(3, [row("1"), row("2")])]);
    const r = await collectOracleJobsResult(
      { ...config, maxPages: 1 },
      f.options,
    );
    expect(r.truncated).toBe(true);
    expect(r.status).toBe("partial");
    expect(r.failures[0].code).toBe("truncated");
  });
  it.each(["short", "duplicate", "changed", "error", "malformed"])(
    "fails incomplete inventory: %s",
    async (kind) => {
      const next =
        kind === "short"
          ? page(4, [])
          : kind === "duplicate"
            ? page(4, [row("1"), row("3")])
            : kind === "changed"
              ? page(5, [row("3"), row("4")])
              : kind === "error"
                ? new Error("offline")
                : { items: [] };
      const f = fixture([page(4, [row("1"), row("2")]), next]);
      const r = await collectOracleJobsResult(config, f.options);
      expect(r.partial).toBe(true);
      expect(r.failures.length).toBeGreaterThan(0);
    },
  );
  it("preserves source-stated pay in description without inferring salary fields", async () => {
    const f = fixture([
      page(1, [row("1")]),
      {
        items: [
          { Id: "1", ExternalDescriptionStr: "<p>Pay: $25–$30 per hour</p>" },
        ],
      },
    ]);
    const r = await collectOracleJobsResult(
      { ...config, fetchDetails: true },
      f.options,
    );
    expect(r.jobs[0].description).toBe("<p>Pay: $25–$30 per hour</p>");
    expect(r.jobs[0]).not.toHaveProperty("salary");
    expect(r.status).toBe("complete");
  });
  it("reports detail failures separately", async () => {
    const f = fixture([page(1, [row("1")]), { items: [{ Id: "wrong" }] }]);
    const r = await collectOracleJobsResult(
      { ...config, fetchDetails: true },
      f.options,
    );
    expect(r.detailFailures).toHaveLength(1);
    expect(r.status).toBe("partial");
  });
  it("accepts a verified empty inventory", async () => {
    const f = fixture([page(0, [])]);
    expect((await collectOracleJobsResult(config, f.options)).status).toBe(
      "complete",
    );
  });
});
