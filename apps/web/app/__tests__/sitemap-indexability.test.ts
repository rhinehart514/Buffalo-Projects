import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { generateMetadata as eventMetadata } from "../(utilities)/events/[eventId]/page";
import { generateMetadata as jobMetadata } from "../(utilities)/jobs/[jobId]/page";
import sitemap from "../sitemap";

const JOB_DETAIL =
  /^\/jobs\/(?!employer\/|location\/|sector\/|entry-level-it$)([^/]+)$/u;
const EVENT_DETAIL = /^\/events\/([^/]+)$/u;

function robotsIndex(metadata: Metadata): boolean | undefined {
  const robots = metadata.robots;
  return robots instanceof Object ? robots.index : undefined;
}

// Search Console reports a sitemap URL that answers noindex, 404 or another
// canonical as an indexing error, so every listed detail page must agree with
// the sitemap at the same moment.
describe("sitemap detail pages", async () => {
  const entries = await sitemap();
  const paths = entries.map((entry) => new URL(entry.url).pathname);

  it("lists only job pages that are indexable and self-canonical", async () => {
    const jobPaths = paths.filter((path) => JOB_DETAIL.test(path));
    expect(jobPaths.length).toBeGreaterThan(0);
    const mismatches: string[] = [];
    for (const path of jobPaths) {
      const jobId = JOB_DETAIL.exec(path)![1]!;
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

  it("lists only event pages that are indexable and self-canonical", async () => {
    const eventPaths = paths.filter((path) => EVENT_DETAIL.test(path));
    expect(eventPaths.length).toBeGreaterThan(0);
    const mismatches: string[] = [];
    for (const path of eventPaths) {
      const eventId = EVENT_DETAIL.exec(path)![1]!;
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
