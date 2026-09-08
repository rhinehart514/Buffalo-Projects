import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { middleware } from "../middleware";

describe("Project creation compatibility redirect", () => {
  it("opens the creation flow before mounting the authenticated layout", () => {
    const response = middleware(
      new NextRequest("http://localhost/app/projects/new?from=profile&new=0"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/app?from=profile&new=1",
    );
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("preserves the creation request through the unauthenticated return path", () => {
    const response = middleware(new NextRequest("http://localhost/app?new=1"));
    const destination = new URL(response.headers.get("location") ?? "");

    expect(destination.pathname).toBe("/signin");
    expect(destination.searchParams.get("redirect")).toBe("/app?new=1");
  });

  it("allows the canonical destination when the session hint exists", () => {
    const request = new NextRequest("http://localhost/app?new=1");
    request.cookies.set("buffalo-auth", "1");

    expect(middleware(request).headers.get("location")).toBeNull();
  });
});
