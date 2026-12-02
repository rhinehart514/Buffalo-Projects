import { describe, expect, it } from "vitest";

import {
  builderProfileDecisionPending,
  builderProfileNeedsMaking,
  requiresBuilderProfile,
} from "./builderProfileGuard";

describe("builder profile guard", () => {
  it("requires a Builder only on personal workspace routes", () => {
    expect(requiresBuilderProfile("/app")).toBe(true);
    expect(requiresBuilderProfile("/app/team?tab=1")).toBe(true);
    expect(requiresBuilderProfile("/organizations/x/claim")).toBe(false);
    expect(requiresBuilderProfile("/admin")).toBe(false);
    expect(requiresBuilderProfile("/app/settings")).toBe(false);
    expect(requiresBuilderProfile("/app/settingsx")).toBe(true);
  });

  it("makes a Builder in place only for a confirmed Builder-less account with no Organization team", () => {
    const destination = "/app";
    expect(
      builderProfileNeedsMaking({
        destination,
        builder: "absent",
        organizationTeam: "none",
      }),
    ).toBe(true);
    for (const builder of ["present", "unknown", "checking"] as const) {
      expect(
        builderProfileNeedsMaking({
          destination,
          builder,
          organizationTeam: "none",
        }),
      ).toBe(false);
    }
    for (const organizationTeam of ["some", "checking"] as const) {
      expect(
        builderProfileNeedsMaking({
          destination,
          builder: "absent",
          organizationTeam,
        }),
      ).toBe(false);
    }
    expect(
      builderProfileNeedsMaking({
        destination: "/organizations/x/claim",
        builder: "absent",
        organizationTeam: "none",
      }),
    ).toBe(false);
  });

  it("holds rendering only while the decision is still open", () => {
    expect(
      builderProfileDecisionPending({
        destination: "/app",
        builder: "checking",
        organizationTeam: "none",
      }),
    ).toBe(true);
    expect(
      builderProfileDecisionPending({
        destination: "/app",
        builder: "absent",
        organizationTeam: "checking",
      }),
    ).toBe(true);
    expect(
      builderProfileDecisionPending({
        destination: "/app",
        builder: "present",
        organizationTeam: "checking",
      }),
    ).toBe(false);
    expect(
      builderProfileDecisionPending({
        destination: "/admin",
        builder: "checking",
        organizationTeam: "checking",
      }),
    ).toBe(false);
  });
});
