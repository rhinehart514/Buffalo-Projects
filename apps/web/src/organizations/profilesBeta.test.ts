import { afterEach, describe, expect, it, vi } from "vitest";

import { claimAdmitted } from "./profilesBeta";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("claims beta", () => {
  it("lets in listed emails only", () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", " Maker@example.com ,other@example.com");
    vi.stubEnv("ADMIN_EMAILS", "");
    expect(claimAdmitted("maker@example.com")).toBe(true);
    expect(claimAdmitted("stranger@example.com")).toBe(false);
  });

  it("reads both env lists, ignoring case and spaces", () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "");
    vi.stubEnv("PROFILES_BETA_EMAILS", "listed@example.com");
    vi.stubEnv("ADMIN_EMAILS", "Boss@example.com");
    expect(claimAdmitted(" boss@EXAMPLE.com")).toBe(true);
    expect(claimAdmitted("LISTED@example.com")).toBe(true);
    expect(claimAdmitted("maker@example.com")).toBe(false);
  });

  it("lets everyone in once the beta is open", () => {
    vi.stubEnv("PROFILES_BETA_OPEN", "true");
    expect(claimAdmitted("stranger@example.com")).toBe(true);
  });
});
