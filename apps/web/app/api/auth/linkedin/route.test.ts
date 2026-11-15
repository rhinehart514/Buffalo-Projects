import { describe, expect, it, vi } from "vitest";

import { NextRequest } from "next/server";

import { GET } from "./route";

function request(headers?: HeadersInit): NextRequest {
  return new NextRequest("https://buffalo.example/api/auth/linkedin", {
    headers,
  });
}

describe("GET /api/auth/linkedin", () => {
  it("keeps organization-claim sign-in in the account-only email flow", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "client-123");
    const response = GET(
      new NextRequest(
        "https://buffalo.example/api/auth/linkedin?redirect=%2Forganizations%2Fexample%2Fclaim",
      ),
    );
    const location = new URL(response.headers.get("location") ?? "");

    expect(location.origin).toBe("https://buffalo.example");
    expect(location.pathname).toBe("/signin");
    expect(location.searchParams.get("redirect")).toBe(
      "/organizations/example/claim",
    );
    expect(response.cookies.get("linkedin_oauth_state")).toBeUndefined();
  });

  it("binds a safe return path to this OAuth attempt", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "client-123");
    const response = GET(
      new NextRequest(
        "https://buffalo.example/api/auth/linkedin?redirect=%2Fapp%3Fnew%3D1",
      ),
    );
    const location = new URL(response.headers.get("location") ?? "");

    expect(response.cookies.get("linkedin_oauth_return")?.value).toBe(
      `${location.searchParams.get("state")}:/app?new=1`,
    );
    expect(response.headers.get("set-cookie")).toContain(
      "Path=/api/auth/linkedin",
    );
  });

  it("clears a previous return cookie when no safe destination is supplied", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "client-123");
    const response = GET(
      new NextRequest(
        "https://buffalo.example/api/auth/linkedin?redirect=%2F%5Cexample.com",
      ),
    );

    expect(response.cookies.get("linkedin_oauth_return")?.value).toBe("");
  });

  it("falls back to sign-in when LinkedIn is not configured", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "");

    const response = GET(request());

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://buffalo.example/signin?linkedin=not_configured",
    );
  });

  it("returns users to the same-origin settings account section", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "");

    const response = GET(
      request({ referer: "https://buffalo.example/app/settings" }),
    );

    expect(response.headers.get("location")).toBe(
      "https://buffalo.example/app/settings?linkedin=not_configured#account",
    );
  });

  it("does not trust an external or malformed referer", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "");

    const external = GET(
      request({ referer: "https://attacker.example/app/settings" }),
    );
    const malformed = GET(request({ referer: "://not-a-url" }));

    expect(external.headers.get("location")).toBe(
      "https://buffalo.example/signin?linkedin=not_configured",
    );
    expect(malformed.headers.get("location")).toBe(
      "https://buffalo.example/signin?linkedin=not_configured",
    );
  });

  it("starts the OAuth flow with a short-lived CSRF cookie", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "client-123");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    vi.stubEnv("NODE_ENV", "production");

    const response = GET(request());
    const location = new URL(response.headers.get("location") ?? "");
    const cookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(307);
    expect(location.origin).toBe("https://www.linkedin.com");
    expect(location.pathname).toBe("/oauth/v2/authorization");
    expect(location.searchParams.get("client_id")).toBe("client-123");
    expect(location.searchParams.get("redirect_uri")).toBe(
      "https://buffaloprojects.com/api/auth/linkedin/callback",
    );
    expect(location.searchParams.get("scope")).toBe("openid profile email");
    expect(location.searchParams.get("state")).toMatch(/^[0-9a-f]{32}$/);
    expect(cookie).toContain("linkedin_oauth_state=");
    expect(cookie).toContain("Max-Age=600");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=lax");
    expect(cookie).toContain("Secure");
  });

  it("uses the local callback default when no site URL is configured", () => {
    vi.stubEnv("LINKEDIN_CLIENT_ID", "client-123");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");

    const response = GET(request());
    const location = new URL(response.headers.get("location") ?? "");

    expect(location.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/auth/linkedin/callback",
    );
  });
});
