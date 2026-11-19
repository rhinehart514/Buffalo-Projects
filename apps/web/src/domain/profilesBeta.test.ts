import { afterEach, describe, expect, it, vi } from "vitest";

import {
  admittedToProfilesBeta,
  listedForProfilesBeta,
  profilesBetaGates,
} from "./profilesBeta";

const person = {
  email: "maker@example.com",
  emailVerified: true,
  isAdmin: false,
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("profiles beta", () => {
  it("lets in admins and listed verified emails only", () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", " Maker@example.com ,other@example.com");
    vi.stubEnv("ADMIN_EMAILS", "");
    expect(admittedToProfilesBeta(person)).toBe(true);
    expect(admittedToProfilesBeta({ ...person, emailVerified: false })).toBe(
      false,
    );
    expect(
      admittedToProfilesBeta({ ...person, email: "stranger@example.com" }),
    ).toBe(false);
    expect(
      admittedToProfilesBeta({
        email: null,
        emailVerified: false,
        isAdmin: true,
      }),
    ).toBe(true);
  });

  it("lets in a verified email admitted from the waitlist, keeping the env lists as an override", () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "listed@example.com");
    vi.stubEnv("ADMIN_EMAILS", "Boss@example.com");
    expect(admittedToProfilesBeta(person, { admitted: true })).toBe(true);
    expect(admittedToProfilesBeta(person, { admitted: false })).toBe(false);
    expect(
      admittedToProfilesBeta(
        { ...person, emailVerified: false },
        { admitted: true },
      ),
    ).toBe(false);
    expect(
      admittedToProfilesBeta(
        { ...person, email: "listed@example.com" },
        { admitted: false },
      ),
    ).toBe(true);
    expect(listedForProfilesBeta(" boss@EXAMPLE.com")).toBe(true);
    expect(listedForProfilesBeta("maker@example.com")).toBe(false);
  });

  it("lets everyone in once the beta is open", () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "true");
    expect(
      admittedToProfilesBeta({
        email: null,
        emailVerified: false,
        isAdmin: false,
      }),
    ).toBe(true);
  });

  it("closes the workspace but not account settings or admin", () => {
    expect(profilesBetaGates("/app")).toBe(true);
    expect(profilesBetaGates("/app/team/join/abc")).toBe(true);
    expect(profilesBetaGates("/app/settings")).toBe(false);
    expect(profilesBetaGates("/admin")).toBe(false);
    expect(profilesBetaGates("/apple")).toBe(false);
  });
});
