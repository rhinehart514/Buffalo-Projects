import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { RETIRED_ADDRESSES, retiredAddress } from "../retiredAddresses";

import { TECH_PULSE_REPORT_INDEX } from "@/data/reports/techPulseReportIndex";

const SITE = "https://buffaloprojects.com";

function at(path: string) {
  const found = retiredAddress(new URL(path, SITE));
  return found
    ? [found.row.status, found.location.href.slice(SITE.length)]
    : null;
}

/**
 * Every old address with a query on it, so each line says whether the new
 * page keeps it. Each row of the table answers at least one of these.
 */
const EVERY_ADDRESS: readonly (readonly [string, number, string])[] = [
  ["/?saved=1&ref=x", 301, "/saved?ref=x"],
  ["/map?saved=1&ref=x", 301, "/saved?ref=x"],
  ["/field?ref=x", 301, "/?ref=x"],
  ["/events/this-week?ref=x", 301, "/events?ref=x"],
  ["/events/this-weekend?ref=x", 301, "/weekend?ref=x"],
  [
    "/jobs/employer/tops-friendly-markets/amherst?ref=x",
    301,
    "/jobs/employer/tops-friendly-markets?ref=x",
  ],
  [
    "/data/jobs/cite/29-1141?via=mcp",
    301,
    "/data/jobs/cite?occupation=29-1141&via=mcp",
  ],
  ["/jobs/full-time?ref=x", 301, "/jobs?show=full-time&ref=x"],
  ["/jobs/part-time?page=2", 301, "/jobs?show=part-time&page=2"],
  ["/jobs/remote", 301, "/jobs?show=remote"],
  [
    "/reports/tech-hiring-pulse?ref=x",
    307,
    `${TECH_PULSE_REPORT_INDEX[0]!.path}?ref=x`,
  ],
  [
    "/jobs/part-time/amherst?page=2",
    301,
    "/jobs/location/amherst?show=part-time&page=2",
  ],
  ["/tonight?ref=x", 301, "/events?when=today&ref=x"],
  ["/events/hosted-abc123/stage?ref=x", 301, "/events/hosted-abc123"],
  ["/check?ref=x", 301, "/projects"],
  ["/check?address=example.com&ref=x", 301, "/projects?start=example.com"],
  ["/check/card?ref=x", 301, "/projects?ref=x"],
  ["/check/badge.svg?ref=x", 301, "/projects?ref=x"],
  ["/methodology?ref=x", 301, "/about?ref=x#how-we-check"],
  ["/methodology/jobs-and-events?ref=x", 301, "/about?ref=x"],
  ["/support?ref=x", 301, "/about?ref=x#contact"],
  ["/legal/credits?ref=x", 301, "/about?ref=x#credits"],
  ["/guides/buffalo-jobs?ref=x", 301, "/jobs?ref=x"],
  ["/week?ref=x", 301, "/saved?ref=x"],
  [
    "/sources?connect=github&project=tract",
    301,
    "/projects?view=sources&connect=github&project=tract",
  ],
  ["/new?ref=x", 308, "/"],
  ["/new/today", 308, "/"],
  ["/new/mine-t1?ref=x", 308, "/"],
  ["/new/jobs?ref=x", 308, "/jobs"],
  ["/new/events", 308, "/events"],
  ["/new/money", 308, "/funding"],
  ["/new/places", 308, "/places-to-sell"],
  ["/new/agent", 308, "/developers"],
  ["/new-this-week?ref=x", 301, "/jobs?show=new&ref=x"],
  ["/guides/ai-events-buffalo?ref=x", 301, "/guides/learn-ai-buffalo?ref=x"],
  ["/guides/wny-ai-resources?ref=x", 301, "/guides/learn-ai-buffalo?ref=x"],
  ["/chatgpt?ref=x", 301, "/developers?ref=x#chatgpt"],
  ["/releases?door=21", 301, "/changelog"],
  ["/releases/door.ics?date=2026-12-28", 301, "/changelog"],
  ["/vision?ref=x", 301, "/"],
  ["/vision/jobs", 301, "/"],
  ["/build-season?ref=x", 301, "/"],
  ["/build-season/events", 301, "/"],
  ["/cohorts/october-13/calendar.ics?ref=x", 301, "/tuesdays/calendar.ics"],
  ["/cohorts/october-13/opening-night.ics", 301, "/tuesdays/calendar.ics"],
  ["/tuesdays/opening-night.ics?ref=x", 301, "/tuesdays/calendar.ics"],
  [
    "/cohorts/interest?group=business",
    301,
    "/tuesdays?group=business#interest",
  ],
  ["/cohorts?ref=x", 301, "/tuesdays?ref=x"],
  ["/cohorts/october-13/why", 301, "/tuesdays"],
  ["/open-cohort?from=map&q=robots", 301, "/tuesdays?from=map&q=robots"],
  ["/spaces/469-franklin?ref=x", 301, "/tuesdays?ref=x"],
  ["/spaces?ref=x", 301, "/organizations"],
  ["/spaces/register", 301, "/organizations"],
  ["/builders?ref=x", 307, "/projects"],
  ["/b/ada?add=github.com%2Fa%2Fb", 307, "/projects?add=github.com%2Fa%2Fb"],
  ["/beta?code=ROOM", 308, "/projects"],
  ["/join?token=invitation", 308, "/projects"],
  ["/signup?redirect=%2Fapp%2Fsettings", 308, "/projects"],
  [
    "/signup?redirect=%2Forganizations%2Fexample%2Fclaim&code=ROOM",
    308,
    "/signin?redirect=%2Forganizations%2Fexample%2Fclaim",
  ],
  ["/grid?ref=x", 308, "/projects"],
  ["/asks?query=design", 308, "/projects"],
  ["/asks/abc123", 308, "/projects"],
  ["/shipped?ref=x", 308, "/projects"],
  ["/science-fair?ref=x", 308, "/projects"],
  ["/exhibits", 308, "/projects"],
  ["/exhibits/abc123", 308, "/projects"],
  ["/production/abc123?ref=x", 308, "/projects"],
  ["/app/profile?ref=x", 308, "/app/settings?ref=x#account"],
  ["/app/profile/vouches", 308, "/app/settings#account"],
  ["/app/portfolio", 308, "/app"],
  ["/app/today", 308, "/app"],
  ["/app/sources", 308, "/app"],
  ["/app/import?github=connected", 308, "/app?github=connected"],
  ["/app/projects", 308, "/app"],
  ["/app/projects/new", 308, "/app"],
  ["/app/project/ada/puck", 308, "/app"],
  ["/app/private", 308, "/app"],
  ["/app/profile-preview", 308, "/app"],
  ["/app/team", 308, "/app"],
  ["/app/team/join/abc", 308, "/app"],
  ["/app/next", 308, "/app"],
  ["/app/build", 308, "/app"],
  ["/app/intelligence", 308, "/app"],
  ["/app/actions/", 308, "/app"],
  ["/app/people", 308, "/app"],
  ["/app/calls", 308, "/app"],
  ["/app/p/abc123?from=email&project=x", 308, "/app?project=abc123&from=email"],
  ["/app/abc123", 308, "/app?project=abc123"],
  ["/app/connect/seed-wny?ref=x", 308, "/organizations/seed-wny?ref=x"],
  ["/manage/intelligence?ref=x", 308, "/admin"],
  ["/manage/actions", 308, "/admin"],
  ["/manage?ref=x", 308, "/app"],
  ["/manage/spaces/example", 308, "/app"],
  ["/data?ref=x", 308, "/data/jobs?ref=x"],
  ["/terms?ref=x", 308, "/legal/terms"],
  ["/privacy", 308, "/legal/privacy"],
];

describe("retiredAddress", () => {
  it.each(EVERY_ADDRESS)("sends %s with a %i to %s", (from, status, to) => {
    expect(at(from)).toEqual([status, to]);
  });

  it("answers the same with a slash at the end", () => {
    for (const [from, status, to] of EVERY_ADDRESS) {
      const url = new URL(from, SITE);
      if (url.pathname !== "/" && !url.pathname.endsWith("/")) {
        expect(at(`${url.pathname}/${url.search}`)).toEqual([status, to]);
      }
    }
  });

  it("walks every row of the table, and no row hides behind an earlier one", () => {
    const answered = new Set(
      EVERY_ADDRESS.map(([from]) => retiredAddress(new URL(from, SITE))?.row),
    );
    expect(RETIRED_ADDRESSES.filter((row) => !answered.has(row))).toEqual([]);
  });

  it("never sends anyone on to another retired address", () => {
    for (const [, , to] of EVERY_ADDRESS) {
      expect(at(to)).toBeNull();
    }
  });

  it.each([
    "/",
    "/?q=nurse",
    "/map?q=welder",
    "/saved",
    "/events",
    "/events/stage",
    "/events/some-event-2026-12-10",
    "/projects",
    "/visionary",
    "/about",
    "/guides/learn-ai-buffalo",
    "/tuesdays",
    "/tuesdays/calendar.ics",
    "/changelog",
    "/releases/feed.xml",
    "/releases/feed.json",
    "/cohorts-guide",
    "/spacesuit",
    "/b/ada/p1",
    "/grid/share-token",
    "/asks-and-offers",
    "/shipped-goods",
    "/management",
    "/terms-of-use",
    "/app",
    "/app/",
    "/app/settings",
    "/app/settings/x",
    "/application",
  ])("leaves %s alone", (path) => {
    expect(at(path)).toBeNull();
  });

  it("lets the CDN keep the Cohort and Space answers, and no others", () => {
    const kept = EVERY_ADDRESS.filter(
      ([from]) => retiredAddress(new URL(from, SITE))?.row.cached,
    ).map(([from]) => from.split(/[/?]/u)[1]);
    expect(new Set(kept)).toEqual(
      new Set(["cohorts", "tuesdays", "open-cohort", "spaces"]),
    );
  });
});

/** Every source file the site is built from, tests and fixtures aside. */
function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" || entry.name === "__fixtures__"
        ? []
        : sourceFiles(path);
    }
    return /\.tsx?$/u.test(entry.name) &&
      !/\.(?:test|fixture)\.tsx?$/u.test(entry.name)
      ? [path]
      : [];
  });
}

/** Paths that link nowhere. */
const NOT_LINKS = new Set([
  // The doors sign-in may not send anyone back to.
  "src/lib/authReturnPath.ts: /signup",
  "src/lib/authReturnPath.ts: /join",
  "src/lib/authReturnPath.ts: /beta",
  // The one name every handle counts under in analytics.
  "src/services/analyticsPolicy.ts: /b/:handle",
]);

describe("links inside the site", () => {
  it("never point at an old address that only redirects away", () => {
    // `/app/team` once sent "Manage team" to Your projects. Link to where a
    // thing lives now; retiredAddresses.ts lists the addresses that are old.
    const retired = ["src", "app"]
      .flatMap((directory) => sourceFiles(resolve(process.cwd(), directory)))
      .filter((file) => !file.endsWith("lib/retiredAddresses.ts"))
      .flatMap((file) =>
        [
          ...readFileSync(file, "utf8")
            .replace(/^\s*(?:\*|\/\*|\/\/).*$/gmu, "")
            .matchAll(/["'`](\/(?:[a-z?][^"'`\s$]*)?)(\$\{)?/gu),
        ]
          // `/jobs/${slug}` links under /jobs, not to /jobs itself.
          .filter(
            ([, path, filled]) =>
              at(path!) !== null && (!filled || at(`${path}x`) !== null),
          )
          .map((match) => match[1]!)
          .map((href) => `${file.slice(process.cwd().length + 1)}: ${href}`),
      )
      .filter((link) => !NOT_LINKS.has(link));
    expect(retired).toEqual([]);
  });
});
