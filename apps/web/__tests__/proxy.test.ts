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
    ["/?q=nurse", "/map?q=nurse"],
    ["/?layers=job&q=civic", "/map?layers=job&q=civic"],
    ["/?layers=event", "/map?layers=event"],
    ["/?saved=1", "/map?saved=1"],
    ["/?item=event%3A1", "/map?item=event%3A1"],
  ])("lands the old map address %s on the map at %s", (path, to) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    const location = new URL(response.headers.get("location")!);
    expect(`${location.pathname}${location.search}`).toBe(to);
  });
  it("leaves the home itself, and a home link with a ref, on the week", () => {
    for (const path of ["/", "/?ref=x", "/?utm_source=news"]) {
      expect(proxy(request(path)).headers.has("location")).toBe(false);
    }
  });
  it.each([
    ["/manage", "/app"],
    ["/manage/", "/app"],
    ["/manage/organizations/organization%3Aexample", "/app"],
    ["/manage/organizations/example/invitation?invitation=one", "/app"],
    ["/manage/spaces/example", "/app"],
    ["/manage/cohorts/example", "/app"],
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
  it.each(["/b/ada", "/b/ada/", "/b/nobody-at-all"])(
    "sends the builder page %s to Your projects for everyone, signed in or out",
    (path) => {
      for (const cookie of [undefined, "buffalo-auth=1"]) {
        const response = proxy(
          request(`${path}?add=github.com%2Fa%2Fb`, cookie),
        );
        expect(response.status).toBe(307);
        const location = new URL(response.headers.get("location")!);
        expect(location.pathname).toBe("/projects");
        expect(location.searchParams.get("add")).toBe("github.com/a/b");
      }
    },
  );
  it.each(["/b/ada/p1", "/b/nobody-at-all/p1"])(
    "asks for sign in at %s when signed out, the same for every address",
    (path) => {
      const response = proxy(request(path));
      const location = new URL(response.headers.get("location")!);
      expect(location.pathname).toBe("/signin");
      expect(location.searchParams.get("redirect")).toBe(path);
    },
  );
  it("opens a project's address for someone signed in", () => {
    expect(
      proxy(request("/b/ada/p1", "buffalo-auth=1")).headers.has("location"),
    ).toBe(false);
  });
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
    ["/beta", "https://buffaloprojects.com/projects"],
    ["/beta?code=ROOM", "https://buffaloprojects.com/projects"],
    ["/join", "https://buffaloprojects.com/projects"],
    [
      "/join?start=account&redirect=%2Fapp",
      "https://buffaloprojects.com/projects",
    ],
    ["/join?token=invitation", "https://buffaloprojects.com/projects"],
    ["/signup", "https://buffaloprojects.com/projects"],
    [
      "/signup?redirect=%2Fapp%2Fsettings&code=ROOM",
      "https://buffaloprojects.com/projects",
    ],
    // An Organization claim signs in on /signin, without a Builder.
    [
      "/signup?redirect=%2Forganizations%2Fexample%2Fclaim",
      "https://buffaloprojects.com/signin?redirect=%2Forganizations%2Fexample%2Fclaim",
    ],
    // An external escape in the return path never rides along.
    [
      "/signup?redirect=%2F%5Cexample.com",
      "https://buffaloprojects.com/projects",
    ],
    ["/grid", "https://buffaloprojects.com/projects"],
    // Asks were cut: the index and each old ask land on /projects.
    ["/asks", "https://buffaloprojects.com/projects"],
    [
      "/asks?query=design&cursor=abc123",
      "https://buffaloprojects.com/projects",
    ],
    ["/asks/abc123", "https://buffaloprojects.com/projects"],
  ])("sends the old door %s to its one home for good", (path, location) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(location);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it("keeps shared views where they are", () => {
    expect(proxy(request("/grid/share-token")).headers.has("location")).toBe(
      false,
    );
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
  it.each([
    ["/events/this-week", "/events"],
    ["/events/this-weekend", "/events?when=weekend"],
    ["/tonight", "/events?when=today"],
    ["/field", "/"],
    ["/check?address=example.com", "/projects?start=example.com"],
  ])("sends the folded page %s to %s for good", (path, to) => {
    const response = proxy(request(path));
    expect(response.status).toBe(301);
    const location = new URL(response.headers.get("location")!);
    expect(`${location.pathname}${location.search}`).toBe(to);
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
    ["/cohorts/october-13/opening-night.ics", "/tuesdays/calendar.ics"],
    ["/tuesdays/opening-night.ics", "/tuesdays/calendar.ics"],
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
    "/shipped",
    "/shipped?askQuery=design&askCursor=abc123#asks",
    "/exhibits",
    "/exhibits/abc123",
    "/science-fair?cursor=abc123",
    "/production",
    "/production/abc123",
  ])("permanently moves the retired %s to /projects", (path) => {
    const response = proxy(request(path));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/projects",
    );
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
  it.each(["/asks-and-offers", "/shipped-goods", "/vision"])(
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
  it("sends the old new-project address to your page", () => {
    expect(proxy(request("/app/projects/new")).headers.get("location")).toBe(
      "https://buffaloprojects.com/app",
    );
  });
  it("answers old profile addresses before the signed-in layout mounts", () => {
    const response = proxy(request("/app/profile/vouches"));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/app/settings#account",
    );
  });
});
