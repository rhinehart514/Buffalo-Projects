import { describe, expect, it } from "vitest";

import type { CompiledSurface } from "@buffalo/surface-runtime";

import { renderOrganizationObject } from "./organizations";

function compiledOrganizationSurface(
  organization: CompiledSurface["projection"]["data"],
): CompiledSurface {
  return {
    surface: "object",
    state: "return",
    renderer: {
      id: "organizations.organization-object",
      version: "1.0.0",
      description: "Organization Object",
      reference: "organizations/renderers#organizationObject",
    },
    projection: {
      id: "organization:example",
      recordType: "organizations.organization",
      data: organization,
    },
    slots: {
      source: {
        id: "source:example",
        label: "Example source",
        url: "https://example.org",
      },
      observation: { observedAt: "2026-09-03T00:00:00.000Z" },
      uncertainty: { level: "source-backed" },
      authority: {
        kind: "organization",
        id: "organization:example",
        label: "Example Organization",
      },
      nextAction: {
        id: "organization-source",
        label: "View source",
        href: "https://example.org",
      },
    },
  };
}

describe("Organization surface", () => {
  it("renders a fully validated Organization summary", () => {
    const surface = compiledOrganizationSurface({
      organization: {
        id: "organization:example",
        slug: "example-organization",
        displayName: "Example Organization",
        aliases: ["Example"],
        identityState: "reviewed",
        lifecycle: "active",
        stewardship: "stewarded",
        canonicalWebsite: "https://example.org",
        authoredDescription: "Builds useful things.",
        authoredLinks: [],
        revision: 2,
      },
    });

    expect(renderOrganizationObject(surface)).toMatchObject({
      id: "organization:example",
      slug: "example-organization",
      displayName: "Example Organization",
      aliases: ["Example"],
      revision: 2,
    });
  });

  it("falls back instead of trusting a partial Organization summary", () => {
    const surface = compiledOrganizationSurface({
      organization: {
        id: "organization:spoofed",
        slug: "spoofed",
        displayName: "Partial data",
      },
    });

    expect(renderOrganizationObject(surface)).toMatchObject({
      id: "organization:example",
      slug: "organization",
      displayName: "Example Organization",
      identityState: "provisional",
      stewardship: "unclaimed",
      revision: 0,
    });
  });
});
