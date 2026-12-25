import { describe, expect, it } from "vitest";

import { businessName } from "./businessName";

// Every name here is invented.
describe("which names in a record belong to a business", () => {
  it.each([
    "Jane Doe",
    "DOE, JANE M",
    "Jane Church",
    "Jane Doe, Owner",
    "c/o Jane Doe",
    "Marble and Rye",
    "",
    null,
  ])("withholds %s", (written) => {
    expect(businessName(written)).toBeNull();
  });

  it.each([
    "Evans Bank, N.A.",
    "Print Plus, Inc.",
    "JOE'S",
    "The Lark",
    "Elm Street 716",
    "CVS/Pharmacy",
  ])("keeps %s as written", (written) => {
    expect(businessName(written)).toBe(written);
  });

  it.each([
    ["JANE DOE DBA CORNER DELI", "CORNER DELI"],
    ["Elmwood Realty, Jane Doe", "Elmwood Realty"],
    ["Royal Red Hots LLC - Jane Doe", "Royal Red Hots LLC"],
    ["JANE DOE - PARKING LOT", "PARKING LOT"],
    ["Elm Holdings LLC c/o Jane Doe", "Elm Holdings LLC"],
  ])("drops the person beside the business in %s", (written, kept) => {
    expect(businessName(written)).toBe(kept);
  });
});
