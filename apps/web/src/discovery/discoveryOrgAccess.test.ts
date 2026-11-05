import { describe, expect, it } from "vitest";

import { isDiscoveryOrgActive } from "@/discovery/discoveryOrgAccess";

describe("discovery organization access", () => {
  it("requires both verification and enabled MCP access", () => {
    expect(isDiscoveryOrgActive({ verified: true, mcpEnabled: true })).toBe(
      true,
    );
    expect(isDiscoveryOrgActive({ verified: false, mcpEnabled: true })).toBe(
      false,
    );
    expect(isDiscoveryOrgActive({ verified: true, mcpEnabled: false })).toBe(
      false,
    );
  });
});
