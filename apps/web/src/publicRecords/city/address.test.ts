import { describe, expect, it } from "vitest";

import { matchStreet, parseAddress, streetIndex } from "./address";

/** Street names as the city's parcel list writes them. */
const CITY = streetIndex([
  "ALDEN",
  "ALLEN",
  "DELAWARE",
  "MAIN",
  "NIAGARA",
  "NIAGARA SQ",
  "NORTH ST",
  "NORTH ST EAST",
  "SEVENTH",
  "SOUTH PARK",
  "ST LOUIS AVE",
  "ST LOUIS PL",
  "UTICA EAST",
  "UTICA WEST",
]);

function read(value: string) {
  const parsed = parseAddress(value);
  if (parsed.kind !== "address") {
    return parsed.kind;
  }
  const match = matchStreet(parsed.street, CITY);
  return match.kind === "match"
    ? `${parsed.number} ${match.street}`
    : match.kind === "several"
      ? match.streets
      : "none";
}

describe("reading a Buffalo address as people type it", () => {
  it.each([
    "341 Delaware Ave",
    "341 delaware avenue, buffalo ny 14202",
    "341 Delaware",
    "341 Delawere Ave Apt 2",
    "Unit 4, 341 Delaware Ave.",
    "341A Delaware",
    "341-343 Delaware Ave #3",
    "341 Deleware Av 2nd floor",
    "341 Delaware upper",
  ])("reads %s", (typed) => {
    expect(read(typed)).toBe("341 Delaware");
  });

  it("says when it had to read a misspelling", () => {
    expect(matchStreet("DELAWARE AVE", CITY)).toMatchObject({ reread: false });
    expect(matchStreet("DELAWERE AVE", CITY)).toMatchObject({ reread: true });
  });

  it.each([
    ["10 W Utica St", "10 Utica West"],
    ["100 7th St", "100 Seventh"],
    ["100 S Park Ave", "100 South Park"],
    ["100 E North St", "100 North St East"],
    ["65 Niagra Sq", "65 Niagara Sq"],
    ["65 Niagra St", "65 Niagara"],
  ])("reads %s as %s", (typed, address) => {
    expect(read(typed)).toBe(address);
  });

  it("offers every street that fits instead of picking one", () => {
    expect(read("10 Utica St")).toEqual(["Utica East", "Utica West"]);
    expect(read("100 Saint Louis")).toEqual(["St Louis Ave", "St Louis Pl"]);
    expect(read("5 alen st")).toEqual(["Alden", "Allen"]);
  });

  it.each([
    ["1235 Main st Amherst", "outside_city"],
    ["3435 Main St, Williamsville NY 14221", "outside_city"],
    ["99 grant st west seneca ny", "outside_city"],
    ["City Hall", "no_number"],
    ["Delaware Ave", "no_number"],
    ["341", "no_street"],
    ["50 Zxqwerty St", "none"],
  ])("does not guess at %s", (typed, answer) => {
    expect(read(typed)).toBe(answer);
  });
});
