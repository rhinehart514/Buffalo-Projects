import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import sitemap from "../../app/sitemap";
import { proxy } from "../../proxy";
import { HOLIDAY_THEMES, holidayThemePath } from "../events/holidays";
import { LATEST_JOBS_EDITION } from "../reports/editions";
import { jobsEditionPath } from "../reports/jobsEditionPaths";

import {
  googleRobotsTag,
  isGooglePage,
  listedGooglePages,
  MOST_GOOGLE_PAGES,
} from "./googlePages";

import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

const robots = (path: string) =>
  proxy(new NextRequest(`https://buffaloprojects.com${path}`)).headers.get(
    "x-robots-tag",
  );

describe("the pages Google is offered", () => {
  it("are few, and none arrives with a day's data", async () => {
    const offered = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(offered).toContain("/");
    expect(offered).toContain("/jobs");
    expect(offered.length).toBeLessThanOrEqual(MOST_GOOGLE_PAGES);
    expect(listedGooglePages().length).toBeLessThanOrEqual(MOST_GOOGLE_PAGES);
    expect(offered.filter((path) => !isGooglePage(path))).toEqual([]);
  });

  it("include every holiday and the latest jobs report", () => {
    for (const { slug } of HOLIDAY_THEMES) {
      expect(isGooglePage(holidayThemePath(slug)), slug).toBe(true);
    }
    expect(isGooglePage(jobsEditionPath(LATEST_JOBS_EDITION.edition))).toBe(
      true,
    );
  });
});

describe("every other page", () => {
  it("asks Googlebot alone to leave it out", () => {
    for (const path of [
      "/map",
      "/jobs/location/buffalo",
      "/jobs/employer/tops-friendly-markets",
      "/organizations/acv-auctions",
      "/a-page-nobody-has-made-yet",
    ]) {
      expect(robots(path), path).toBe("googlebot: noindex");
    }
  });

  it("leaves the host's own copy of the site to its stricter rule", () => {
    const response = proxy(
      new NextRequest("https://buffaloprojects.com/map", {
        headers: { "x-forwarded-host": "web--buffalo.us-east4.hosted.app" },
      }),
    );
    expect(response.headers.get("x-robots-tag")).toBeNull();
  });

  it("leaves listed pages, files and APIs to their own rule", () => {
    for (const path of [
      "/",
      "/jobs",
      "/jobs?q=welder",
      "/events/",
      "/sitemap.xml",
      "/llms.txt",
      "/api/jobs",
    ]) {
      expect(robots(path), path).toBeNull();
    }
    expect(googleRobotsTag("/jobs/")).toBeNull();
  });
});
