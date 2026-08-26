import { afterEach, describe, expect, it, vi } from "vitest";

import { DELETE, POST } from "../route";

describe("/api/auth/session", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sets an httpOnly, same-site, secure production session cookie with a 30-day expiry", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = POST();
    const cookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true });
    expect(cookie).toContain("buffalo-auth=1");
    expect(cookie).toContain("Max-Age=2592000");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=lax");
    expect(cookie).toContain("Secure");
  });

  it("clears the session cookie with matching security attributes", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = DELETE();
    const cookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true });
    expect(cookie).toContain("buffalo-auth=");
    expect(cookie).toContain("Max-Age=0");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=lax");
    expect(cookie).toContain("Secure");
  });

  it("omits Secure for local development while preserving httpOnly protection", () => {
    vi.stubEnv("NODE_ENV", "development");
    const cookie = POST().headers.get("set-cookie") ?? "";
    expect(cookie).toContain("HttpOnly");
    expect(cookie).not.toContain("Secure");
  });
});
