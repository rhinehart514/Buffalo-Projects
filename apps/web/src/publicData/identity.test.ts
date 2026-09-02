import { describe, expect, it } from "vitest";

import {
  canonicalIdentityKey,
  createPublicIdentityRegistry,
  organizationIdentity,
  placeIdentity,
  sourceIdentity,
} from "./identity";

describe("public data identities", () => {
  it("keeps provisional identities isolated to the source that observed them", () => {
    expect(canonicalIdentityKey("M&T Bank")).toBe(
      canonicalIdentityKey("M and T Bank"),
    );
    expect(
      organizationIdentity("M&T Bank", { sourceId: "source:one" }).id,
    ).toBe(organizationIdentity("M and T Bank", { sourceId: "source:one" }).id);
    expect(
      organizationIdentity("Acme", { sourceId: "source:one" }).id,
    ).not.toBe(organizationIdentity("Acme", { sourceId: "source:two" }).id);
    expect(placeIdentity("Main Hall", { sourceId: "source:one" }).id).not.toBe(
      placeIdentity("Main Hall", { sourceId: "source:two" }).id,
    );
    expect(
      organizationIdentity("UBHacking", { sourceId: "source:one" }),
    ).toEqual(organizationIdentity("UB Hacking", { sourceId: "source:two" }));
  });

  it("keeps sources and places in distinct identity namespaces", () => {
    const source = sourceIdentity(
      "TechBuffalo",
      "https://www.techbuffalo.org/events?utm_source=directory",
    );
    const place = placeIdentity("TechBuffalo, Buffalo, NY", {
      sourceId: source.id,
    });

    expect(source).toMatchObject({
      ownerName: "TechBuffalo",
      canonicalUrl: "https://techbuffalo.org/events",
    });
    expect(source.id).toMatch(/^source:/);
    expect(place.id).toMatch(/^place:/);
    expect(source.id).not.toBe(place.id);
  });

  it("resolves reviewed 469 Franklin names to one public Place", () => {
    const sourceIds = ["source:469", "source:event-calendar"];
    const names = [
      "469 Franklin",
      "469 Franklin Street",
      "469 Franklin St.",
      "469 Franklin Makerspace",
    ];

    const resolvedIds = new Set(
      names.map(
        (name, index) =>
          placeIdentity(name, {
            sourceId: sourceIds[index % sourceIds.length]!,
          }).id,
      ),
    );

    expect(resolvedIds).toEqual(new Set(["place:469-franklin-2pr4ah"]));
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

    expect(
      organizationIdentity(
        "Tech Buffalo",
        { sourceId: "source:old" },
        registry,
      ),
    ).toEqual(
      organizationIdentity("TechBuffalo", { sourceId: "source:new" }, registry),
    );
    expect(
      placeIdentity("469 Franklin St.", { sourceId: "source:old" }, registry),
    ).toEqual(
      placeIdentity(
        "469 Franklin Street",
        { sourceId: "source:new" },
        registry,
      ),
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
