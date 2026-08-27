import { describe, expect, it } from "vitest";

import {
  canonicalIdentityKey,
  createPublicIdentityRegistry,
  organizationIdentity,
  placeIdentity,
  sourceIdentity,
} from "./identity";

describe("public data identities", () => {
  it("keeps one organization identity across harmless name variations", () => {
    expect(canonicalIdentityKey("M&T Bank")).toBe(
      canonicalIdentityKey("M and T Bank"),
    );
    expect(organizationIdentity("M&T Bank").id).toBe(
      organizationIdentity("M and T Bank").id,
    );
    expect(organizationIdentity("UBHacking")).toEqual(
      organizationIdentity("UB Hacking"),
    );
  });

  it("keeps sources and places in distinct identity namespaces", () => {
    const source = sourceIdentity(
      "TechBuffalo",
      "https://www.techbuffalo.org/events?utm_source=directory",
    );
    const place = placeIdentity("TechBuffalo, Buffalo, NY");

    expect(source).toMatchObject({
      ownerName: "TechBuffalo",
      canonicalUrl: "https://techbuffalo.org/events",
    });
    expect(source.id).toMatch(/^source:/);
    expect(place.id).toMatch(/^place:/);
    expect(source.id).not.toBe(place.id);
  });

  it("keeps identities stable across explicitly registered names and URLs", () => {
    const registry = createPublicIdentityRegistry({
      organizations: [
        {
          key: "techbuffalo",
          name: "TechBuffalo",
          aliases: ["Tech Buffalo"],
        },
      ],
      places: [
        {
          key: "469-franklin",
          label: "469 Franklin Street",
          aliases: ["469 Franklin St."],
        },
      ],
      sources: [
        {
          key: "techbuffalo-events",
          ownerName: "TechBuffalo",
          canonicalUrl: "https://techbuffalo.org/events",
          aliases: ["https://techbuffalo.org/calendar"],
        },
      ],
    });

    expect(organizationIdentity("Tech Buffalo", registry)).toEqual(
      organizationIdentity("TechBuffalo", registry),
    );
    expect(placeIdentity("469 Franklin St.", registry)).toEqual(
      placeIdentity("469 Franklin Street", registry),
    );
    expect(
      sourceIdentity(
        "Tech Buffalo",
        "https://techbuffalo.org/calendar?utm_source=old-link",
        registry,
      ),
    ).toEqual(
      sourceIdentity("TechBuffalo", "https://techbuffalo.org/events", registry),
    );
  });

  it("rejects ambiguous aliases instead of silently merging identities", () => {
    expect(() =>
      createPublicIdentityRegistry({
        organizations: [
          { key: "one", name: "One", aliases: ["Shared"] },
          { key: "two", name: "Two", aliases: ["Shared"] },
        ],
      }),
    ).toThrow("Ambiguous organization identity alias");
  });
});
