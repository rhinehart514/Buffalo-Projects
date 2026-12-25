import { describe, expect, it } from "vitest";

import { artsAwardsSchema, loadArtsAwards, searchArtsAwards } from "./arts";
import { socrataClient } from "./socrata";
import { uncachedRead } from "./timedRead";

// Invented rows in the shape data.ny.gov returns.
const ROWS = [
  {
    grant_year: "2025",
    grantee: "Elm Dance Company",
    city: "Buffalo",
    county: "Erie",
    program: "Dance",
    category: "General Support",
    grant_amount: "10000",
  },
  {
    grant_year: "2024",
    grantee: "Lake Arts Council",
    city: "Jamestown",
    county: "Chautauqua",
    program: "Individual Artists",
    category: "Support for Artists",
    project_title: "Jane Doe: Lake Songs",
    grant_amount: "8000",
  },
  {
    grant_year: "2024",
    grantee: "Lake Arts Council",
    city: "Jamestown",
    county: "Chautauqua",
    program: "Individual Artists",
    category: "Film Independent Projects",
    project_title: "A film by Jane Doe",
    grant_amount: "5000",
  },
  {
    grant_year: "2024",
    grantee: "Faraway Arts",
    county: "Kings",
    grant_amount: "1",
  },
];

const load = (status = 200) =>
  loadArtsAwards(
    socrataClient(async (url) =>
      Response.json(url.includes("/api/views/") ? {} : ROWS, { status }),
    ),
    uncachedRead,
  );
const nobody = () => false;

describe("past state arts grants", () => {
  it("finds grants by town, field and county, newest first", async () => {
    const read = await load();
    const all = artsAwardsSchema.parse(
      searchArtsAwards(read, { limit: 1 }, nobody),
    );
    expect(all).toMatchObject({ total: 3, totalUsd: 23_000 });
    expect(all.awards).toHaveLength(1);
    expect(all.coverage.years).toEqual({ from: 2024, to: 2025 });
    const find = (query: string) =>
      searchArtsAwards(read, { query, limit: 10 }, nobody).total;
    expect(find("jamestown")).toBe(2);
    expect(find("dance")).toBe(1);
    expect(
      searchArtsAwards(read, { county: "Erie", limit: 10 }, nobody).total,
    ).toBe(1);
  });

  it("keeps the project and drops the artist's name, link included", async () => {
    const read = await load();
    const found = searchArtsAwards(
      read,
      { forArtists: true, limit: 10 },
      nobody,
    );
    expect(found.awards.map(({ project }) => project)).toEqual([
      "Lake Songs",
      null,
    ]);
    expect(JSON.stringify(found)).not.toMatch(/doe|project_title/iu);
    expect(
      searchArtsAwards(read, { query: "Doe", limit: 10 }, nobody).total,
    ).toBe(0);
  });

  it("leaves out an organization that asked to be", async () => {
    const found = searchArtsAwards(
      await load(),
      { limit: 10 },
      (name) => name === "Elm Dance Company",
    );
    expect(found.total).toBe(2);
  });

  it("says the source failed instead of answering none", async () => {
    await expect(load(503)).rejects.toThrow(/503/u);
    const found = artsAwardsSchema.parse(
      searchArtsAwards(null, { limit: 10 }, nobody),
    );
    expect(found.coverage.source.ok).toBe(false);
    expect(found.coverage.note).toContain("did not answer");
  });
});
