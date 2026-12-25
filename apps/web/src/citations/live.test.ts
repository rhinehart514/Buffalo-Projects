import { describe, expect, it } from "vitest";

import { citationKit, citationKitPathFor, citationOccupations } from "./live";

import { bundledProjection } from "@/test/publishedReads";

describe("live citation kits", () => {
  it("cites a posting's occupation under the line the state reports it on", () => {
    expect(citationKitPathFor("15-1252")).toBe("/data/jobs/cite/15-1252");
    // The state reports home health and personal care aides combined.
    expect(citationKitPathFor("31-1121")).toBe("/data/jobs/cite/31-1120");
    expect(citationKitPathFor("99-9999")).toBeNull();
  });

  it("has a kit for every occupation it lists and none for unknown codes", () => {
    const projection = bundledProjection();
    const occupations = citationOccupations(projection);
    expect(occupations.length).toBeGreaterThan(600);
    const nurses = citationKit("29-1141", projection);
    expect(nurses?.title).toBe("Registered Nurses");
    expect(nurses?.paragraph).toContain(
      "The New York State Department of Labor counts about",
    );
    expect(nurses?.openings).toBe(
      occupations.find((entry) => entry.socCode === "29-1141")?.openings,
    );
    expect(citationKit("31-1121", projection)).toBeNull();
    expect(citationKit("constructor", projection)).toBeNull();
  });
});
