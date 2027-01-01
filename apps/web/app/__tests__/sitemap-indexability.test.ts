import "@/test/pinJobsSnapshotClock";

import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { eventPath } from "@/lib/pagePaths";
import { PUBLISHED_JOB_DESCRIPTIONS } from "@/jobs/descriptionStore";
import { jobPath } from "@/jobs/publicPresentation";
import { getPublicJobs } from "@/jobs/read";
import {
  EMPTY_SITE_STATE,
  planSearchNotifications,
} from "@/searchNotifications/plan";

import { generateMetadata as eventMetadata } from "../(utilities)/events/[eventId]/page";
import { generateMetadata as jobMetadata } from "../(utilities)/jobs/[jobId]/page";
import { publicPageIndex } from "../publicPageIndex";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";
import { BUNDLED_JOBS, bundledEvents } from "@/test/publishedReads";

pinClockToJobsSnapshot();

// Detail pages are picked from the published jobs and events, so hub pages
// such as /jobs/pay or /events/this-week are not mistaken for a listing.
const JOB_PATHS = new Set(getPublicJobs(new Date(), BUNDLED_JOBS).map(jobPath));
const EVENT_PATHS = new Set(bundledEvents().map(({ id }) => eventPath(id)));

function lastSegment(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function robotsIndex(metadata: Metadata): boolean | undefined {
  const robots = metadata.robots;
  return robots instanceof Object ? robots.index : undefined;
}

// A search engine told of a page that answers noindex, 404 or another canonical
// counts it as an error, so every listed detail page must agree with the index
// of public pages at the same moment.
describe("indexed detail pages", async () => {
  const entries = await publicPageIndex();
  const paths = entries.map(({ path }) => path);

  it("never lists a project card, whether cards are on or off", () => {
    expect(paths.filter((path) => path.startsWith("/c/"))).toEqual([]);
  });

  it("lists only job pages that are indexable and self-canonical", async () => {
    const jobPaths = paths.filter((path) => JOB_PATHS.has(path));
    expect(jobPaths.length).toBeGreaterThan(0);
    const mismatches: string[] = [];
    for (const path of jobPaths) {
      const jobId = lastSegment(path);
      const metadata = await jobMetadata({
        params: Promise.resolve({ jobId }),
      });
      const canonical = metadata.alternates?.canonical;
      if (robotsIndex(metadata) !== true || !String(canonical).endsWith(path)) {
        mismatches.push(
          `${path} index=${robotsIndex(metadata)} canonical=${String(canonical)}`,
        );
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("lists no job page IndexNow would never hear about", () => {
    const { indexNow } = planSearchNotifications(
      EMPTY_SITE_STATE,
      {
        jobs: { ...BUNDLED_JOBS, descriptions: PUBLISHED_JOB_DESCRIPTIONS },
        events: null,
      },
      { siteUrl: "" },
    );
    const announced = new Set(indexNow);
    const unannounced = paths.filter(
      (path) =>
        /^\/jobs(?:\/|$)/u.test(path) &&
        !announced.has(path) &&
        // Ships with the code, like /funding: the daily jobs data never changes it.
        path !== "/jobs/apprenticeships" &&
        // These may be held through a dip by history the plan doesn't have.
        !/^\/jobs\/(?:employer|sector)\/[^/]+$/u.test(path),
    );
    expect(unannounced).toEqual([]);
  });

  it("lists only event pages that are indexable and self-canonical", async () => {
    const eventPaths = paths.filter((path) => EVENT_PATHS.has(path));
    expect(eventPaths.length).toBeGreaterThan(0);
    const mismatches: string[] = [];
    for (const path of eventPaths) {
      const eventId = lastSegment(path);
      const metadata = await eventMetadata({
        params: Promise.resolve({ eventId }),
      });
      const canonical = metadata.alternates?.canonical;
      if (robotsIndex(metadata) !== true || !String(canonical).endsWith(path)) {
        mismatches.push(
          `${path} index=${robotsIndex(metadata)} canonical=${String(canonical)}`,
        );
      }
    }
    expect(mismatches).toEqual([]);
  });
});
