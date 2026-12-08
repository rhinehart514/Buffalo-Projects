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
    ["/manage/actions", "/admin/actions"],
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
  it.each([
    ["/join", "https://buffaloprojects.com/beta"],
    [
      "/join?start=account&redirect=%2Fapp",
      "https://buffaloprojects.com/beta?redirect=%2Fapp",
    ],
    [
      "/join?code=ROOM&redirect=%2Finvite%2Fabc",
      "https://buffaloprojects.com/beta?redirect=%2Finvite%2Fabc&code=ROOM",
    ],
    ["/signup", "https://buffaloprojects.com/beta"],
    [
      "/signup?redirect=%2Fapp%2Fsettings&code=ROOM",
      "https://buffaloprojects.com/beta?redirect=%2Fapp%2Fsettings&code=ROOM",
    ],
    // An external escape in the return path never rides along.
    ["/signup?redirect=%2F%5Cexample.com", "https://buffaloprojects.com/beta"],
    [
      "/join?redirect=https%3A%2F%2Fexample.com&code=ROOM",
      "https://buffaloprojects.com/beta?code=ROOM",
    ],
    ["/grid", "https://buffaloprojects.com/builders"],
    ["/asks", "https://buffaloprojects.com/builders?show=asks"],
    [
      "/asks?query=%20design%20",
      "https://buffaloprojects.com/builders?show=asks&query=design",
    ],
    [
      "/asks?query=design&cursor=abc123",
      "https://buffaloprojects.com/builders?show=asks&query=design&cursor=abc123",
    ],
    [
      "/asks?cursor=../bad&utm_source=x",
      "https://buffaloprojects.com/builders?show=asks",
    ],
  ])("sends the old door %s to its one home for good", (path, location) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(location);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it("keeps the collaboration invite, Organization sign-up and shared views where they are", () => {
    for (const path of [
      "/join?token=invitation",
      "/signup?redirect=%2Forganizations%2Fexample%2Fclaim",
      "/grid/share-token",
      "/beta?code=ROOM",
    ]) {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    }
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
      expect(proxy(request("/chatgpt")).status).toBe(200);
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
  it.each([
    ["/open-cohort", "/tuesdays"],
    ["/open-cohort?from=map&q=robots", "/tuesdays?from=map&q=robots"],
    ["/cohorts", "/tuesdays"],
    ["/cohorts/interest?group=business", "/tuesdays?group=business#interest"],
    ["/cohorts/october-13", "/tuesdays"],
    ["/cohorts/october-13/why", "/tuesdays"],
    ["/cohorts/october-13/open-house", "/tuesdays"],
    ["/cohorts/some-cohort", "/tuesdays"],
    ["/cohorts/october-13/calendar.ics", "/tuesdays/calendar.ics"],
    ["/cohorts/october-13/opening-night.ics", "/tuesdays/opening-night.ics"],
    ["/spaces", "/organizations"],
    ["/spaces/469-franklin", "/tuesdays"],
    ["/spaces/register", "/organizations"],
  ])("permanently redirects the retired address %s", (from, to) => {
    const response = proxy(request(from));
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(
      `https://buffaloprojects.com${to}`,
    );
  });
  it("leaves look-alike addresses alone", () => {
    for (const path of ["/tuesdays", "/cohorts-guide", "/spacesuit"]) {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    }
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
    ["/shipped", "https://buffaloprojects.com/builders?show=asks"],
    [
      "/shipped?askQuery=design&askCursor=abc123#asks",
      "https://buffaloprojects.com/builders?show=asks&query=design&cursor=abc123",
    ],
    [
      "/shipped?exhibitCursor=abc123",
      "https://buffaloprojects.com/builders?show=asks",
    ],
    ["/exhibits", "https://buffaloprojects.com/builders?show=asks"],
    ["/exhibits/abc123", "https://buffaloprojects.com/builders?show=asks"],
    [
      "/science-fair?cursor=abc123",
      "https://buffaloprojects.com/builders?show=asks",
    ],
    ["/production", "https://buffaloprojects.com/builders?show=asks"],
    ["/production/abc123", "https://buffaloprojects.com/builders?show=asks"],
  ])("permanently moves the retired %s to the asks index", (path, location) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(location);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it.each(["/asks/abc123", "/asks-and-offers", "/shipped-goods", "/vision"])(
    "leaves %s where it is",
    (path) => {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    },
  );
  it.each([
    ["/build-season", "https://buffaloprojects.com/vision"],
    ["/build-season/events", "https://buffaloprojects.com/vision/events"],
    [
      "/build-season?utm_source=x",
      "https://buffaloprojects.com/vision?utm_source=x",
    ],
  ])("permanently moves %s to the vision page", (path, location) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(location);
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
