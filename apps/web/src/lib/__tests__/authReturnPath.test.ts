import { describe, expect, it } from "vitest";

import { authReturnPath } from "../authReturnPath";

describe("authReturnPath", () => {
  it.each([
    "/app?new=1",
    "/app/team",
    "/admin/intelligence?tab=access",
    "/organizations/example/claim",
    "/app/project-1#work",
  ])("retains the exact local work destination %s", (path) => {
    expect(authReturnPath(path)).toBe(path);
  });

  it.each([
    null,
    undefined,
    "",
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/%5cexample.com",
    "/%255cexample.com",
    "/%2fexample.com",
    "/%252fexample.com",
    "/\n/example.com",
    "/%00app",
    "/%zz",
    "/signin",
    "/signin?redirect=/app",
    "/signup/",
    "/join?start=account",
    "/beta?code=ROOM",
    "/app/../signin",
    "/%73ignin",
  ])("rejects an unsafe or looping destination %s", (path) => {
    expect(authReturnPath(path)).toBeNull();
  });
});
