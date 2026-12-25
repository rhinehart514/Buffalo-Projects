import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { socrataClient } from "../socrata";
import {
  BUFFALO_APPROVALS,
  BUFFALO_HOST,
  BUFFALO_LICENSES,
  BUFFALO_PERMITS,
  BUFFALO_ZONING,
} from "../sources";
import { uncachedRead } from "../timedRead";

import { cityRecordsSchema } from "./contracts";
import { readCityRecords } from "./read";

// Invented rows in the shape the city's API returns.
const ROWS = {
  [BUFFALO_PERMITS.id]: [
    {
      apno: "GC1",
      aptype: "GC",
      issued: "2026-05-04T00:00:00.000",
      value: "0",
    },
  ],
  [BUFFALO_LICENSES.id]: [
    license("1", { businessname: "ELM CAFE LLC" }),
    // The city repeats a license for each parcel it covers.
    license("1", { businessname: "ELM CAFE LLC", uniqkey: "k1b" }),
    license("2", { businessname: "DOE, JANE" }),
    license("3", { businessname: "DOE, JANE", dbaname: "CORNER DELI" }),
  ],
  [BUFFALO_APPROVALS.id]: [
    {
      uniqueid: "a1",
      apno: "Z-1",
      reviewtype: "ZONING",
      result: "APPCOND",
      resultdttm: "2025-02-03T00:00:00.000",
    },
  ],
  [BUFFALO_ZONING.id]: [
    { hsenofr: "341", street: "DELAWARE", gcode: "N-1C" },
    { sbl: "9", hsenofr: "345", street: "DELAWARE", gcode: "N-2C" },
  ],
};

function license(
  id: string,
  fields: { businessname: string; dbaname?: string; uniqkey?: string },
) {
  return {
    uniqkey: `k${id}`,
    licenseno: id,
    descript: "Restaurant",
    issdttm: "2023-01-05T00:00:00.000",
    expdttm: "2024-01-05T00:00:00.000",
    address: "341 DELAWARE",
    ...fields,
  };
}

let asked: URL[] = [];
function city({
  down = [],
  rows = ROWS,
}: { down?: string[]; rows?: Record<string, object[]> } = {}) {
  asked = [];
  return socrataClient(
    async (url) => {
      const read = new URL(url);
      asked.push(read);
      const id = /([a-z0-9]{4}-[a-z0-9]{4})\.json$/u.exec(read.pathname)?.[1];
      if (!id || down.includes(id)) {
        return new Response("", { status: 503 });
      }
      if (read.pathname.startsWith("/api/views/")) {
        return Response.json({ rowsUpdatedAt: 1_790_000_000 });
      }
      const group = read.searchParams.get("$group");
      return Response.json(
        group === "street"
          ? [{ street: "DELAWARE" }, { street: "ALLEN" }]
          : group === "descript"
            ? [{ descript: "Restaurant", total: "3" }]
            : (rows[id] ?? []),
      );
    },
    { host: BUFFALO_HOST },
  );
}

async function lookUp(
  query: { address?: string; trade?: string; limit?: number },
  options: Parameters<typeof city>[0] = {},
  optedOut: (name: string) => boolean = () => false,
) {
  return cityRecordsSchema.parse(
    await readCityRecords(
      { limit: 10, ...query },
      { buffalo: city(options), read: uncachedRead, optedOut },
    ),
  );
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("looking up an address in the city's records", () => {
  it("gives each record its date and a link to it", async () => {
    const { address, coverage } = await lookUp({
      address: "341 Delawere Ave Apt 2",
    });
    expect(address).toMatchObject({
      status: "matched",
      address: "341 Delaware",
      zoning: [{ address: "341 Delaware", zone: "N-1C", basis: "address" }],
      permits: {
        total: 1,
        rows: [
          {
            type: "General construction",
            issued: "2026-05-04",
            declaredValue: null,
          },
        ],
      },
      approvals: {
        rows: [{ result: "Approved with conditions", decided: "2025-02-03" }],
      },
    });
    expect(address?.message).toContain("Read as 341 Delaware");
    expect(address?.permits?.rows[0]?.recordUrl).toContain("apno=GC1");
    expect(coverage.area).toBe("City of Buffalo");
    expect(coverage.sources.every(({ ok }) => ok)).toBe(true);
  });

  it("shows a license's expiry date and never calls it active", async () => {
    const found = await lookUp({ address: "341 Delaware Ave" });
    expect(found.address?.licenses?.rows[0]).toMatchObject({
      names: ["ELM CAFE LLC"],
      issued: "2023-01-05",
      expires: "2024-01-05",
    });
    expect(JSON.stringify(found)).not.toMatch(/\bactive\b/iu);
  });

  it("counts a license once and keeps a person's name out, link included", async () => {
    const found = await lookUp({ address: "341 Delaware Ave" });
    const licenses = found.address?.licenses;
    expect(licenses?.total).toBe(3);
    expect(licenses?.rows.map(({ names }) => names)).toEqual([
      ["ELM CAFE LLC"],
      [],
      ["CORNER DELI"],
    ]);
    expect(JSON.stringify(found)).not.toMatch(/doe|jane/iu);
    const link = new URL(licenses?.rows[2]?.recordUrl ?? "");
    const columns = link.searchParams.get("$select")?.split(",");
    expect(columns).toContain("dbaname");
    expect(columns).not.toContain("businessname");
  });

  it("never asks the city for the columns that hold people", async () => {
    await lookUp({ address: "341 Delaware Ave", trade: "restaurant" });
    const reads = asked.filter(({ pathname }) =>
      pathname.startsWith("/resource/"),
    );
    expect(reads.length).toBeGreaterThan(4);
    for (const { searchParams } of reads) {
      expect(searchParams.get("$select")).toBeTruthy();
      expect(searchParams.get("$select")).not.toMatch(
        /applicant|inspector|descofwork|owner|\*/u,
      );
    }
  });

  it("leaves out a business that asked to be", async () => {
    const found = await lookUp(
      { address: "341 Delaware Ave", trade: "restaurant" },
      {},
      (name) => name === "ELM CAFE LLC",
    );
    expect(found.address?.licenses?.total).toBe(2);
    expect(JSON.stringify(found)).not.toContain("ELM CAFE");
  });

  it("names the source that failed and puts nothing in its place", async () => {
    const { address, coverage } = await lookUp(
      { address: "341 Delaware Ave" },
      { down: [BUFFALO_PERMITS.id] },
    );
    expect(address?.permits).toBeNull();
    expect(address?.licenses?.total).toBe(3);
    expect(
      coverage.sources.find(({ name }) => name === BUFFALO_PERMITS.name),
    ).toMatchObject({ ok: false, checkedAt: null, updatedAt: null });
  });

  it("says so when it can't match an address because the city is down", async () => {
    const { address } = await lookUp(
      { address: "341 Delaware Ave" },
      { down: [BUFFALO_ZONING.id] },
    );
    expect(address).toMatchObject({ status: "unavailable", permits: null });
  });

  it("labels a neighbor's zone as nearby, never as this address's", async () => {
    const { address } = await lookUp(
      { address: "343 Delaware Ave" },
      { rows: { [BUFFALO_ZONING.id]: ROWS[BUFFALO_ZONING.id] } },
    );
    expect(address?.zoning?.map(({ basis }) => basis)).toEqual([
      "nearby",
      "nearby",
    ]);
    expect(address?.message).toContain("nothing is listed at this number");
  });

  it("asks nothing of the city for an address outside it", async () => {
    const { address } = await lookUp({ address: "1235 Main St, Amherst" });
    expect(address).toMatchObject({ status: "outside_city", permits: null });
    expect(address?.message).toContain("City of Buffalo only");
    expect(asked).toEqual([]);
  });

  it("keeps typed quotes out of the query", async () => {
    await lookUp({ address: "341 Delaware' or '1'='1", trade: "x' or 1=1" });
    for (const { searchParams } of asked) {
      expect(searchParams.get("$where") ?? "").not.toMatch(/'1'='1|1=1/u);
    }
  });
});

describe("looking up a trade", () => {
  it("lists businesses and counts the names it withholds", async () => {
    const { trade } = await lookUp({ trade: "restaraunt" });
    expect(trade).toMatchObject({
      status: "matched",
      types: ["Restaurant"],
      total: 3,
      namesWithheld: 1,
    });
    expect(trade?.rows.map(({ names }) => names[0])).toEqual([
      "ELM CAFE LLC",
      "CORNER DELI",
    ]);
  });

  it("does not take no match for no license needed", async () => {
    const { trade } = await lookUp({ trade: "barber" });
    expect(trade).toMatchObject({
      status: "not_found",
      allTypes: ["Restaurant"],
    });
    expect(trade?.message).toContain(
      "does not mean the trade needs no license",
    );
  });
});
