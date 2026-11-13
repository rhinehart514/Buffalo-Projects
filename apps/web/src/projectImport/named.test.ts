import { describe, expect, it } from "vitest";

import { importedProjectSchema } from "./github";
import { namedId, namedProject } from "./named";

const NOW = new Date("2026-11-13T15:00:00Z");

describe("a project by its name", () => {
  it("keeps an idea with no address as only what the person typed", () => {
    const idea = namedProject(
      { name: "Campus Plate", line: "Leftover dining-hall food, shared." },
      NOW,
    );
    expect(idea).toMatchObject({
      fullName: "link/named-campus-plate",
      name: "Campus Plate",
      description: "Leftover dining-hall food, shared.",
      liveUrl: null,
      stage: "quiet",
    });
    expect(importedProjectSchema.safeParse(idea).success).toBe(true);
  });

  it("keeps a shop's address without reading it", () => {
    const shop = namedProject(
      { name: "Buffalo Print Co", address: "etsy.com/shop/buffaloprint" },
      NOW,
    );
    expect(shop).toMatchObject({
      liveUrl: "https://etsy.com/shop/buffaloprint",
      stage: "live",
      pictureUrl: null,
    });
  });

  it("gives the same name the same id", () => {
    expect(namedId("Campus  Plate!")).toBe(namedId("campus plate"));
  });
});
