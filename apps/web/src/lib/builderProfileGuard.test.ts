import { describe, expect, it } from "vitest";

import {
  builderProfileDecisionPending,
  builderProfileRedirect,
  builderProfileStartPath,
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

  it("returns to the original destination after setup", () => {
    expect(builderProfileStartPath("/app/team?x=1")).toBe(
      "/join?start=account&redirect=%2Fapp%2Fteam%3Fx%3D1",
    );
  });

  it("redirects only a confirmed Builder-less account with no Organization team", () => {
    const destination = "/app";
    expect(
      builderProfileRedirect({
        destination,
        builder: "absent",
        organizationTeam: "none",
      }),
    ).toBe("/join?start=account&redirect=%2Fapp");
    for (const builder of ["present", "unknown", "checking"] as const) {
      expect(
        builderProfileRedirect({
          destination,
          builder,
          organizationTeam: "none",
        }),
      ).toBeNull();
    }
    for (const organizationTeam of ["some", "checking"] as const) {
      expect(
        builderProfileRedirect({
          destination,
          builder: "absent",
          organizationTeam,
        }),
      ).toBeNull();
    }
    expect(
      builderProfileRedirect({
        destination: "/organizations/x/claim",
        builder: "absent",
        organizationTeam: "none",
      }),
    ).toBeNull();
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
