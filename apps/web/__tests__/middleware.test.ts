import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";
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

describe("middleware", () => {
  it("sets security headers but leaves the embed policy to its handler", () => {
    expect(middleware(request("/")).headers.get("x-frame-options")).toBe(
      "DENY",
    );
    expect(
      middleware(request("/embed/organizations/example")).headers.has(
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
    ["/manage/actions", "/admin/actions"],
  ])("sends the retired workspace address %s to %s for good", (path, to) => {
    const response = middleware(request(path));
    expect(response.status).toBe(308);
    expect(new URL(response.headers.get("location")!).pathname).toBe(to);
  });
  it("does not capture addresses that only start like /manage", () => {
    for (const path of ["/management", "/manage-other"]) {
      expect(middleware(request(path)).headers.has("location")).toBe(false);
    }
  });
  it.each(["/app", "/app/settings", "/admin", "/admin/intelligence"])(
    "requires sign in for %s",
    (path) => {
      const response = middleware(request(path));
      const location = new URL(response.headers.get("location")!);
      expect(location.pathname).toBe("/signin");
      expect(location.searchParams.get("redirect")).toBe(path);
    },
  );
  it.each(["/signin", "/application", "/management", "/administrator"])(
    "does not guard unrelated %s",
    (path) => {
      expect(middleware(request(path)).headers.has("location")).toBe(false);
    },
  );
  it.each(["buffalo-auth=1", "__session=long-session-cookie-for-navigation"])(
    "accepts a current navigation cookie",
    (cookie) => {
      expect(middleware(request("/app", cookie)).headers.has("location")).toBe(
        false,
      );
    },
  );
  it.each([
    "buffalo-auth-token=long-retired-cookie-for-navigation",
    "buffalo-auth=0",
    "__session=short",
  ])("ignores invalid or retired cookies", (cookie) => {
    expect(
      middleware(request("/app", cookie)).headers.get("location"),
    ).toContain("/signin");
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
    expect(middleware(request(path)).headers.has("location")).toBe(false);
  });
  it("preserves explicit account handoffs and directs public visitors to interest", () => {
    expect(middleware(request("/join")).headers.get("location")).toContain(
      "/open-cohort",
    );
    for (const path of [
      "/join?token=invitation",
      "/join?start=account",
      "/join?redirect=%2Fapp",
    ]) {
      expect(middleware(request(path)).headers.has("location")).toBe(false);
    }
    expect(
      middleware(request("/join?redirect=https://evil.example")).headers.get(
        "location",
      ),
    ).toContain("/open-cohort");
  });
  it("permanently redirects the short policy addresses to /legal", () => {
    for (const path of ["/terms", "/privacy"]) {
      const response = middleware(request(path));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(
        `https://buffaloprojects.com/legal${path}`,
      );
    }
    expect(middleware(request("/terms-of-use")).headers.has("location")).toBe(
      false,
    );
  });
  it("answers a real 404 for chat and discovery while intelligence is off", () => {
    const previous = process.env["BUFFALO_INTELLIGENCE_ENABLED"];
    try {
      delete process.env["BUFFALO_INTELLIGENCE_ENABLED"];
      for (const path of ["/chat", "/intelligence", "/intelligence/abc"]) {
        expect(middleware(request(path)).status).toBe(404);
      }
      expect(middleware(request("/chatgpt")).status).toBe(200);
      process.env["BUFFALO_INTELLIGENCE_ENABLED"] = "1";
      expect(middleware(request("/chat")).status).toBe(200);
    } finally {
      if (previous === undefined) {
        delete process.env["BUFFALO_INTELLIGENCE_ENABLED"];
      } else {
        process.env["BUFFALO_INTELLIGENCE_ENABLED"] = previous;
      }
    }
  });
  it("permanently redirects the past October 13 open house", () => {
    const response = middleware(request("/cohorts/october-13/open-house"));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/cohorts/october-13",
    );
  });
  it("sends closed job URLs to a page that still exists, with a 301", () => {
    const table = retiredJobRedirectTable();
    const live = table.live[0]!;
    expect(middleware(request(`/jobs/${live}`)).headers.has("location")).toBe(
      false,
    );
    for (const path of [
      "/jobs",
      "/jobs/role",
      "/jobs/pay",
      "/jobs/entry-level-it",
    ]) {
      expect(middleware(request(path)).headers.has("location")).toBe(false);
    }
    const employer = table.employers.at(-1)!;
    const response = middleware(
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
    ["/asks", "https://buffaloprojects.com/shipped#asks"],
    [
      "/asks?query=design&cursor=abc123",
      "https://buffaloprojects.com/shipped?askQuery=design&askCursor=abc123#asks",
    ],
    ["/exhibits", "https://buffaloprojects.com/shipped#exhibits"],
    [
      "/exhibits?cursor=abc123",
      "https://buffaloprojects.com/shipped?exhibitCursor=abc123#exhibits",
    ],
    ["/science-fair", "https://buffaloprojects.com/shipped#science-fair"],
    [
      "/science-fair?cursor=abc123",
      "https://buffaloprojects.com/shipped?exhibitCursor=abc123#science-fair",
    ],
    ["/production", "https://buffaloprojects.com/shipped#production"],
    [
      "/production?cursor=abc123",
      "https://buffaloprojects.com/shipped?outputCursor=abc123#production",
    ],
  ])("permanently moves %s into the Build area", (path, location) => {
    const response = middleware(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(location);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it.each([
    "/asks/abc123",
    "/exhibits/abc123",
    "/production/abc123",
    "/shipped",
    "/asks-and-offers",
    "/vision",
  ])("leaves %s where it is", (path) => {
    expect(middleware(request(path)).headers.has("location")).toBe(false);
  });
  it.each([
    ["/build-season", "https://buffaloprojects.com/vision"],
    ["/build-season/events", "https://buffaloprojects.com/vision/events"],
    [
      "/build-season?utm_source=x",
      "https://buffaloprojects.com/vision?utm_source=x",
    ],
  ])("permanently moves %s to the vision page", (path, location) => {
    const response = middleware(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(location);
  });
  it("opens the current project creation dialog", () => {
    expect(
      middleware(request("/app/projects/new")).headers.get("location"),
    ).toBe("https://buffaloprojects.com/app?new=1");
  });
  it("answers old profile addresses before the signed-in layout mounts", () => {
    const response = middleware(request("/app/profile/vouches"));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/app/settings#vouches",
    );
  });
});
