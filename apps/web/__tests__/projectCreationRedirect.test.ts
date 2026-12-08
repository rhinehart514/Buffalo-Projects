import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "../proxy";

describe("Project creation compatibility redirect", () => {
  it("preserves the creation request through the unauthenticated return path", () => {
    const response = proxy(new NextRequest("http://localhost/app?new=1"));
    const destination = new URL(response.headers.get("location") ?? "");

    expect(destination.pathname).toBe("/signin");
    expect(destination.searchParams.get("redirect")).toBe("/app?new=1");
  });

  it("allows the canonical destination when the session hint exists", () => {
    const request = new NextRequest("http://localhost/app?new=1");
    request.cookies.set("buffalo-auth", "1");

    expect(proxy(request).headers.get("location")).toBeNull();
  });
});
