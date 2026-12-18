import { describe, expect, it } from "vitest";

import {
  groupRoles,
  placeCount,
  spreadEmployers,
} from "./jobListingPresentation";

const job = (employer: string, title: string) => ({
  employer,
  title,
  location: "Buffalo, NY",
});

const employers = (jobs: ReturnType<typeof job>[]) =>
  spreadEmployers(groupRoles(jobs)).map((group) => group.jobs[0]!.employer);

describe("placeCount", () => {
  it("counts a town once whether or not the source adds the country", () => {
    const posting = job("LeanSite AI", "QA Engineer");
    expect(
      placeCount([posting, { ...posting, location: "Buffalo, NY, US" }]),
    ).toBe(1);
    expect(placeCount([posting, { ...posting, location: "Amherst, NY" }])).toBe(
      2,
    );
  });
});

describe("spreadEmployers", () => {
  it("lets no employer hold more than two rows in a row", () => {
    const jobs = [
      ...["Nurse", "Pharmacist", "Coordinator", "Analyst", "Manager"].map(
        (title) => job("Kaleida Health", title),
      ),
      job("Rich Products", "Sales Coordinator"),
      job("Delaware North", "Cocktail Server"),
    ];
    expect(employers(jobs)).toEqual([
      "Kaleida Health",
      "Kaleida Health",
      "Rich Products",
      "Kaleida Health",
      "Kaleida Health",
      "Delaware North",
      "Kaleida Health",
    ]);
  });

  it("keeps the order when no run is too long", () => {
    const jobs = [
      job("A", "One"),
      job("A", "Two"),
      job("B", "Three"),
      job("A", "Four"),
    ];
    expect(employers(jobs)).toEqual(["A", "A", "B", "A"]);
  });

  it("leaves one employer's list as it is", () => {
    const titles = ["One", "Two", "Three", "Four"];
    expect(
      spreadEmployers(groupRoles(titles.map((title) => job("A", title)))).map(
        (group) => group.title,
      ),
    ).toEqual(titles);
  });
});
