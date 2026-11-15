import { describe, expect, it } from "vitest";

import {
  isResourceAccessRedirect,
  requiresVerifiedResourceAccess,
} from "../resourceAccessRedirect";

describe("isResourceAccessRedirect", () => {
  it.each([
    "/organizations/arca/claim",
    "/organizations/organization%3Aarca/claim?from=record",
  ])("keeps %s out of Builder onboarding", (destination) => {
    expect(isResourceAccessRedirect(destination)).toBe(true);
  });

  it.each([
    null,
    undefined,
    "/app",
    "/organizations/arca",
    "//example.com",
    "/manage",
    "/manage/organizations/example",
    "/management",
    "https://example.com/manage",
  ])("does not classify %s as resource access", (destination) => {
    expect(isResourceAccessRedirect(destination)).toBe(false);
  });
});

describe("resource email verification", () => {
  it("keeps verification for an organization claim", () => {
    expect(requiresVerifiedResourceAccess("/organizations/example/claim")).toBe(
      true,
    );
  });
  it.each([null, "/app", "/manage/organizations/example"])(
    "asks for no verification at %s",
    (path) => {
      expect(requiresVerifiedResourceAccess(path)).toBe(false);
    },
  );
});
