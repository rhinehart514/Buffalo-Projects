import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { generateCohortInterestToken } from "@/incubator/interestToken";

const { removed } = vi.hoisted(() => ({ removed: new Set<string>() }));
vi.mock("@/incubator/interest", () => ({
  unsubscribeCohortInterest: async (id: string) => {
    removed.add(id);
    return true;
  },
}));

import { GET, POST } from "../route";

const NOW = new Date("2026-11-05T12:00:00Z");
const params = (token: string) => ({ params: Promise.resolve({ token }) });
const request = (method = "GET") =>
  new Request("https://buffaloprojects.com", { method });

describe("/api/cohort-interest/unsubscribe/[token]", () => {
  beforeEach(() => {
    removed.clear();
    vi.stubEnv("COHORT_INTEREST_SECRET", "fixture-signing-secret");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("does not unsubscribe on an email-scanner GET and keeps the confirmation private", async () => {
    const token = generateCohortInterestToken("ci_1", "remove");
    const response = await GET(request(), params(token));
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Remove cohort interest?");
    expect(html).toContain(
      `method="post" action="/api/cohort-interest/unsubscribe/${token}"`,
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(removed.size).toBe(0);
  });

  it("removes only the interest identified by a valid signed POST", async () => {
    const token = generateCohortInterestToken("ci_1", "remove");
    const response = await POST(request("POST"), params(token));
    expect(response.status).toBe(200);
    expect([...removed]).toEqual(["ci_1"]);
    expect(await response.text()).toContain("Interest removed");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it.each(["GET", "POST"])(
    "rejects expired tokens on %s without changing state",
    async (method) => {
      const token = generateCohortInterestToken("ci_1", "remove");
      vi.setSystemTime(new Date("2027-11-06T12:00:00Z"));
      const handler = method === "GET" ? GET : POST;
      const response = await handler(request(method), params(token));
      expect(response.status).toBe(410);
      expect(await response.text()).toContain("This link has expired");
      expect(removed.size).toBe(0);
    },
  );

  it("rejects a forged interest ID and a confirmation token as removal authority", async () => {
    const valid = generateCohortInterestToken("ci_1", "remove");
    const forged = Buffer.from(
      Buffer.from(valid, "base64url")
        .toString("utf8")
        .replace("ci_1", "ci_other"),
    ).toString("base64url");
    for (const token of [
      forged,
      generateCohortInterestToken("ci_1", "confirm"),
      "malformed",
    ]) {
      const response = await POST(request("POST"), params(token));
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("This link is not valid");
    }
    expect(removed.size).toBe(0);
  });
});
