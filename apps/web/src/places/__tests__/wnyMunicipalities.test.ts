import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { WNY_PLACES, isStandaloneWnyPlace } from "@/places/geography";
import {
  WNY_COUNTIES,
  findWnyMunicipality,
  listWnyMunicipalities,
} from "@/places/wnyMunicipalities";

describe("WNY municipalities", () => {
  it("covers each of the eight counties", () => {
    const counties = new Set(
      listWnyMunicipalities().map((place) => place.county),
    );
    expect([...counties].sort()).toEqual([...WNY_COUNTIES].sort());
  });

  it("lists every place admission already reads as WNY", () => {
    for (const name of WNY_PLACES) {
      expect(findWnyMunicipality(name)?.name).toBe(name);
      expect(isStandaloneWnyPlace(name)).toBe(true);
    }
    expect(isStandaloneWnyPlace("Medina")).toBe(false);
    expect(isStandaloneWnyPlace("west seneca")).toBe(true);
  });

  it("matches spelling variants to one canonical place and county", () => {
    expect(findWnyMunicipality("WILLIAMSVILLE")).toEqual({
      name: "Williamsville",
      county: "Erie",
    });
    expect(findWnyMunicipality("St Bonaventure")?.name).toBe("St. Bonaventure");
    expect(findWnyMunicipality("LeRoy")).toEqual({
      name: "Le Roy",
      county: "Genesee",
    });
    expect(findWnyMunicipality("Medina")?.county).toBe("Orleans");
  });

  it("rejects places outside the eight counties", () => {
    for (const city of [
      "New York",
      "Rochester",
      "Syracuse",
      "Remote",
      "Toronto",
      "Buffalo/Niagara",
    ]) {
      expect(findWnyMunicipality(city)).toBeNull();
    }
  });
});
