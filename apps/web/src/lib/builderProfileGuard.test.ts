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
    expect(requiresBuilderProfile("/app/profile?tab=1")).toBe(true);
    expect(requiresBuilderProfile("/manage")).toBe(false);
    expect(requiresBuilderProfile("/manage/organizations/x")).toBe(false);
    expect(requiresBuilderProfile("/organizations/x/claim")).toBe(false);
    expect(requiresBuilderProfile("/admin")).toBe(false);
    expect(requiresBuilderProfile("/app/settings")).toBe(false);
    expect(requiresBuilderProfile("/app/settingsx")).toBe(true);
  });

  it("returns to the original destination after setup", () => {
    expect(builderProfileStartPath("/app/profile?x=1")).toBe(
      "/join?start=account&redirect=%2Fapp%2Fprofile%3Fx%3D1",
    );
  });

  it("redirects only a confirmed Builder-less account with nothing managed", () => {
    const destination = "/app";
    expect(
      builderProfileRedirect({
        destination,
        builder: "absent",
        managed: "none",
      }),
    ).toBe("/join?start=account&redirect=%2Fapp");
    for (const builder of ["present", "unknown", "checking"] as const) {
      expect(
        builderProfileRedirect({ destination, builder, managed: "none" }),
      ).toBeNull();
    }
    for (const managed of ["some", "checking"] as const) {
      expect(
        builderProfileRedirect({ destination, builder: "absent", managed }),
      ).toBeNull();
    }
    expect(
      builderProfileRedirect({
        destination: "/manage/cohorts",
        builder: "absent",
        managed: "none",
      }),
    ).toBeNull();
  });

  it("holds rendering only while the decision is still open", () => {
    expect(
      builderProfileDecisionPending({
        destination: "/app",
        builder: "checking",
        managed: "none",
      }),
    ).toBe(true);
    expect(
      builderProfileDecisionPending({
        destination: "/app",
        builder: "absent",
        managed: "checking",
      }),
    ).toBe(true);
    expect(
      builderProfileDecisionPending({
        destination: "/app",
        builder: "present",
        managed: "checking",
      }),
    ).toBe(false);
    expect(
      builderProfileDecisionPending({
        destination: "/manage",
        builder: "checking",
        managed: "checking",
      }),
    ).toBe(false);
  });
});
