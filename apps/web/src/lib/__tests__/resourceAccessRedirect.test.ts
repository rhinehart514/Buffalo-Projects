import { describe, expect, it } from "vitest";

import {
  isResourceAccessRedirect,
  requiresVerifiedResourceAccess,
} from "../resourceAccessRedirect";

describe("isResourceAccessRedirect", () => {
  it.each([
    "/manage",
    "/manage?from=organization",
    "/manage#resources",
    "/manage/spaces/space%3Aexample",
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
    "/management",
    "/manage-other",
    "https://example.com/manage",
  ])("does not classify %s as resource access", (destination) => {
    expect(isResourceAccessRedirect(destination)).toBe(false);
  });
});

describe("resource email verification", () => {
  it.each([
    "/manage/organizations/organization%3Aexample",
    "/manage/organizations/example?tab=team#details",
    "/manage/organizations/example/",
  ])("allows grant-based workspace reads at %s", (path) => {
    expect(requiresVerifiedResourceAccess(path)).toBe(false);
    expect(isResourceAccessRedirect(path)).toBe(true);
  });
  it.each([
    "/manage",
    "/manage/organizations",
    "/manage/spaces/example",
    "/manage/organizations/example/invitation?invitation=one",
    "/organizations/example/claim",
  ])("keeps verification for %s", (path) => {
    expect(requiresVerifiedResourceAccess(path)).toBe(true);
  });
});
