import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { middleware } from "../../../middleware";

describe("middleware security headers", () => {
  it("sends the current header set without the retired XSS auditor header", () => {
    const response = middleware(
      new NextRequest("https://buffaloprojects.com/jobs"),
    );

    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.has("X-XSS-Protection")).toBe(false);
  });

  it("leaves /embed/* framing to the route handler's own CSP", () => {
    const response = middleware(
      new NextRequest("https://buffaloprojects.com/embed/cohorts/c1"),
    );

    expect(response.headers.has("X-Frame-Options")).toBe(false);
  });
});
