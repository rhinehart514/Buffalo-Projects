import { describe, expect, it } from "vitest";

import { linkedinReturnPath } from "../linkedinReturnPath";

describe("LinkedIn return context", () => {
  it("retains the destination for its original OAuth attempt", () => {
    expect(linkedinReturnPath("attempt:/app?new=1", "attempt")).toBe(
      "/app?new=1",
    );
  });

  it.each([
    undefined,
    "older:/app?new=1",
    "attempt://example.com",
    "attempt:/signin",
  ])("discards missing, stale, or unsafe context %s", (cookie) => {
    expect(linkedinReturnPath(cookie, "attempt")).toBeNull();
  });
});
