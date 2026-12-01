import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { retiredJobRedirectTable } from "@/jobs/retiredJobRedirectTable";

function request(path: string, cookie?: string) {
  const incoming = new NextRequest(
    new URL(path, "https://buffaloprojects.com"),
  );
  if (cookie) {
    incoming.headers.set("cookie", cookie);
  }
  return cookie
    ? new NextRequest(incoming.url, { headers: { cookie } })
    : incoming;
}

describe("proxy", () => {
  it("sets security headers but leaves the embed policy to its handler", () => {
    expect(proxy(request("/")).headers.get("x-frame-options")).toBe("DENY");
    expect(
      proxy(request("/embed/organizations/example")).headers.has(
        "x-frame-options",
      ),
    ).toBe(false);
  });
  it.each([
    ["/manage", "/app/team"],
    ["/manage/", "/app/team"],
    ["/manage/organizations/organization%3Aexample", "/app/team"],
    ["/manage/organizations/example/invitation?invitation=one", "/app/team"],
    ["/manage/spaces/example", "/app/team"],
    ["/manage/cohorts/example", "/app/team"],
    ["/manage/intelligence", "/admin/intelligence"],
    ["/manage/actions", "/admin"],
  ])("sends the retired workspace address %s to %s for good", (path, to) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(new URL(response.headers.get("location")!).pathname).toBe(to);
  });
  it("does not capture addresses that only start like /manage", () => {
    for (const path of ["/management", "/manage-other"]) {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    }
  });
  it.each(["/app", "/app/settings", "/admin", "/admin/intelligence"])(
    "requires sign in for %s",
    (path) => {
      const response = proxy(request(path));
      const location = new URL(response.headers.get("location")!);
      expect(location.pathname).toBe("/signin");
      expect(location.searchParams.get("redirect")).toBe(path);
    },
  );
  it.each(["/signin", "/application", "/management", "/administrator"])(
    "does not guard unrelated %s",
    (path) => {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    },
  );
  it.each(["buffalo-auth=1", "__session=long-session-cookie-for-navigation"])(
    "accepts a current navigation cookie",
    (cookie) => {
      expect(proxy(request("/app", cookie)).headers.has("location")).toBe(
        false,
      );
    },
  );
  it.each([
    "buffalo-auth-token=long-retired-cookie-for-navigation",
    "buffalo-auth=0",
    "__session=short",
  ])("ignores invalid or retired cookies", (cookie) => {
    expect(proxy(request("/app", cookie)).headers.get("location")).toContain(
      "/signin",
    );
  });
  it.each([
    "/apply",
    "/targets",
    "/workspace/example",
    "/dashboard",
    "/edit",
    "/showcase",
    "/programs/example",
  ])("does not resurrect retired route %s", (path) => {
    expect(proxy(request(path)).headers.has("location")).toBe(false);
  });
  it("preserves explicit account handoffs and sends a bare /join to sign-in", () => {
    const bare = proxy(request("/join"));
    expect(bare.status).toBe(308);
    expect(bare.headers.get("location")).toBe(
      "https://buffaloprojects.com/signin",
    );
    for (const path of [
      "/join?token=invitation",
      "/join?start=account",
      "/join?redirect=%2Fapp",
    ]) {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    }
    expect(
      proxy(request("/join?redirect=https://evil.example")).headers.get(
        "location",
      ),
    ).toBe("https://buffaloprojects.com/signin");
  });
  it("permanently redirects the short policy addresses to /legal", () => {
    for (const path of ["/terms", "/privacy"]) {
      const response = proxy(request(path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(
        `https://buffaloprojects.com/legal${path}`,
      );
    }
    expect(proxy(request("/terms-of-use")).headers.has("location")).toBe(false);
  });
  it("answers a real 404 for chat and discovery while intelligence is off", () => {
    const previous = process.env["BUFFALO_INTELLIGENCE_ENABLED"];
    try {
      delete process.env["BUFFALO_INTELLIGENCE_ENABLED"];
      for (const path of ["/chat", "/intelligence", "/intelligence/abc"]) {
        expect(proxy(request(path)).status).toBe(404);
      }
      process.env["BUFFALO_INTELLIGENCE_ENABLED"] = "1";
      expect(proxy(request("/chat")).status).toBe(200);
    } finally {
      if (previous === undefined) {
        delete process.env["BUFFALO_INTELLIGENCE_ENABLED"];
      } else {
        process.env["BUFFALO_INTELLIGENCE_ENABLED"] = previous;
      }
    }
  });
  it("permanently redirects the past October 13 open house", () => {
    const response = proxy(request("/cohorts/october-13/open-house"));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/cohorts/october-13",
    );
  });
  it("sends closed job URLs to a page that still exists, with a 301", () => {
    const table = retiredJobRedirectTable();
    const live = table.live[0]!;
    expect(proxy(request(`/jobs/${live}`)).headers.has("location")).toBe(false);
    for (const path of [
      "/jobs",
      "/jobs/role",
      "/jobs/pay",
      "/jobs/entry-level-it",
    ]) {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    }
    const employer = table.employers.at(-1)!;
    const response = proxy(
      request(
        `/jobs/${employer}-a-posting-no-one-saw-zzzzzzz?utm_campaign=google_jobs_apply`,
      ),
    );
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(
      `https://buffaloprojects.com/jobs/employer/${employer}`,
    );
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it.each([
    ["/shipped", "https://buffaloprojects.com/asks"],
    [
      "/shipped?askQuery=design&askCursor=abc123#asks",
      "https://buffaloprojects.com/asks?query=design&cursor=abc123",
    ],
    ["/shipped?exhibitCursor=abc123", "https://buffaloprojects.com/asks"],
    ["/exhibits", "https://buffaloprojects.com/asks"],
    ["/exhibits/abc123", "https://buffaloprojects.com/asks"],
    ["/science-fair?cursor=abc123", "https://buffaloprojects.com/asks"],
    ["/production", "https://buffaloprojects.com/asks"],
    ["/production/abc123", "https://buffaloprojects.com/asks"],
  ])("permanently moves the retired %s to the asks index", (path, location) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(location);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it.each([
    "/asks",
    "/asks?query=design",
    "/asks/abc123",
    "/asks-and-offers",
    "/shipped-goods",
  ])("leaves %s where it is", (path) => {
    expect(proxy(request(path)).headers.has("location")).toBe(false);
  });
  it.each([
    ["/start", "/"],
    ["/start/buffalo-trades-validation", "/"],
    ["/admin/actions", "/admin"],
    ["/open-cohort", "/cohorts/october-13"],
    ["/open-cohort?from=map", "/cohorts/october-13?from=map"],
    ["/cohorts", "/cohorts/october-13"],
    ["/?cohorts=1", "/cohorts/october-13"],
    ["/cohorts/interest", "/cohorts/october-13#updates"],
    ["/cohorts/october-13/open-house", "/cohorts/october-13"],
    ["/spaces", "/cohorts/october-13"],
    ["/spaces/", "/cohorts/october-13"],
    ["/spaces/469-franklin", "/cohorts/october-13"],
    ["/spaces/register", "/organizations/add"],
    ["/early-access", "/organizations/add"],
    ["/reports", "/data/jobs#reports"],
    ["/methodology/jobs-and-events", "/data/jobs#method"],
    ["/chatgpt", "/developers#chatgpt"],
    ["/guides/wny-ai-resources", "/guides/learn-ai-buffalo"],
    ["/vision", "/about#building"],
    ["/vision/events", "/about#building"],
    ["/build-season", "/about#building"],
    ["/build-season?utm_source=x", "/about?utm_source=x#building"],
    ["/organizations/acme/corrections", "/organizations/acme#corrections"],
    ["/signup", "/signin"],
    [
      "/signup?redirect=%2Forganizations%2Fexample%2Fclaim",
      "/signin?redirect=%2Forganizations%2Fexample%2Fclaim",
    ],
  ])("permanently moves the merged page %s to %s", (path, location) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      `https://buffaloprojects.com${location}`,
    );
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it.each([
    "/startups",
    "/spaces/an-approved-space",
    "/reports/buffalo-jobs",
    "/reports/buffalo-jobs/2026-09",
    "/reports/tech-hiring-pulse/2026-09",
    "/cohorts/october-13",
    "/cohorts/october-13/why",
    "/guides/learn-ai-buffalo",
    "/visionary",
  ])("leaves the live page %s alone", (path) => {
    expect(proxy(request(path)).headers.has("location")).toBe(false);
  });
  it("answers a real 404 for the operator page while intelligence is off", () => {
    const previous = process.env["BUFFALO_INTELLIGENCE_ENABLED"];
    try {
      delete process.env["BUFFALO_INTELLIGENCE_ENABLED"];
      expect(
        proxy(request("/admin/intelligence", "buffalo-auth=1")).status,
      ).toBe(404);
      expect(proxy(request("/admin", "buffalo-auth=1")).status).toBe(200);
      process.env["BUFFALO_INTELLIGENCE_ENABLED"] = "1";
      expect(
        proxy(request("/admin/intelligence", "buffalo-auth=1")).status,
      ).toBe(200);
    } finally {
      if (previous === undefined) {
        delete process.env["BUFFALO_INTELLIGENCE_ENABLED"];
      } else {
        process.env["BUFFALO_INTELLIGENCE_ENABLED"] = previous;
      }
    }
  });
  it("opens the current project creation dialog", () => {
    expect(proxy(request("/app/projects/new")).headers.get("location")).toBe(
      "https://buffaloprojects.com/app?new=1",
    );
  });
  it("answers old profile addresses before the signed-in layout mounts", () => {
    const response = proxy(request("/app/profile/vouches"));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/app/settings#vouches",
    );
  });
});
