// @vitest-environment node
import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { getSiteUrl } from "@/utils/env";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
let delivered: string[];
function signup(email: string, notify = false) {
  return new Request(`${getSiteUrl()}/api/build-season`, {
    method: "POST",
    headers: {
      origin: new URL(getSiteUrl()).origin,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email,
      role: "builder",
      consent: true,
      website: "",
      notify: notify ? { piece: "events", when: "live" } : undefined,
    }),
  });
}
beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  fixture = installAdminNetworkFixture("signup-fixture", "fixture@example.org");
  delivered = [];
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("UNSUBSCRIBE_SECRET", "test-only-unsubscribe-secret");
  vi.stubGlobal(
    "fetch",
    async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.resend.com/emails");
      delivered.push(String(init?.body));
      return new Response("{}");
    },
  );
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("build-season production signup wiring", () => {
  it("persists normalized consent once and sends one confirmation for duplicate requests", async () => {
    for (let index = 0; index < 2; index++) {
      const response = await POST(signup("  Reader@Example.org  "));
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ status: "received" });
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    const id = createHash("sha256")
      .update("build-season-2027:reader@example.org")
      .digest("hex");
    expect(fixture.values.get(`buildSeasonInterest/${id}`)).toMatchObject({
      email: "reader@example.org",
      role: "builder",
      consent: true,
      season: "2027",
      consentVersion: "build-season-drop-v1",
      piece: null,
      notifyWhen: null,
    });
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toContain("reader@example.org");
    expect(delivered[0]).toContain("/api/build-season/unsubscribe/");
  });
  it("keeps piece notifications separate and retains signup if confirmation fails", async () => {
    vi.stubGlobal(
      "fetch",
      async () => new Response("unavailable", { status: 503 }),
    );
    const response = await POST(signup("notify@example.org", true));
    expect(response.status).toBe(201);
    const id = createHash("sha256")
      .update("build-season-2027:notify@example.org:events")
      .digest("hex");
    expect(fixture.values.get(`buildSeasonInterest/${id}`)).toMatchObject({
      email: "notify@example.org",
      piece: "events",
      notifyWhen: "live",
      consentVersion: "build-season-notify-v1",
    });
  });
  it("saves consent even with no configured mailer", async () => {
    for (const key of ["RESEND_API_KEY", "SMTP_USER", "SMTP_PASS"]) {
      vi.stubEnv(key, "");
    }
    expect((await POST(signup("no-mail@example.org"))).status).toBe(201);
    expect(
      [...fixture.values.values()].some(
        (value) => value.email === "no-mail@example.org",
      ),
    ).toBe(true);
    expect(delivered).toEqual([]);
  });
});
