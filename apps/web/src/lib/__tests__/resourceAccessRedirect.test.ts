import { describe, expect, it } from "vitest";

import { isResourceAccessRedirect } from "../resourceAccessRedirect";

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
