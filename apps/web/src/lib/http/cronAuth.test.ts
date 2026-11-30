// @vitest-environment node
import { describe, expect, it } from "vitest";

import { cronAuthorized } from "./cronAuth";

describe("cronAuthorized", () => {
  const request = (authorization?: string) =>
    new Request("https://buffaloprojects.com/api/cron/data-freshness", {
      headers: authorization ? { Authorization: authorization } : {},
    });

  it("requires the exact bearer secret", () => {
    expect(cronAuthorized(request("Bearer s3cret"), "s3cret")).toBe(true);
    expect(cronAuthorized(request(), "s3cret")).toBe(false);
    expect(cronAuthorized(request("Bearer s3cres"), "s3cret")).toBe(false);
    expect(cronAuthorized(request("bearer s3cret"), "s3cret")).toBe(false);
    expect(cronAuthorized(request("Bearer "), "")).toBe(false);
    expect(cronAuthorized(request("Bearer s3cret"), "")).toBe(false);
  });
});
