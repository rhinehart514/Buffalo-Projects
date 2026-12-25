// @vitest-environment node
import { existsSync, globSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import nextConfig from "../../next.config.mjs";

import { shareCardImage } from "./shareCard";

import OrganizationImage from "../../app/(public)/organizations/[slug]/opengraph-image";
import EventCard, {
  contentType as eventImageType,
} from "../../app/(utilities)/events/[eventId]/opengraph-image";
import { revalidate as eventPageRevalidate } from "../../app/(utilities)/events/[eventId]/page";
import JobCard from "../../app/(utilities)/jobs/[jobId]/opengraph-image";
import { revalidate as jobPageRevalidate } from "../../app/(utilities)/jobs/[jobId]/page";

import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { jobSlug } from "@/jobs/publicPresentation";
import { getPublicJobs } from "@/jobs/read";
import * as organizations from "@/organizations/capabilities";

import "@/test/pinJobsSnapshotClock";

function sharedSeconds(response: Response): number {
  const header = response.headers.get("cache-control") ?? "";
  return Number(/s-maxage=(\d+)/u.exec(header)?.[1] ?? 0);
}

describe("share images at the CDN", () => {
  it("sends an event's image as a small JPEG, kept as long as its page", async () => {
    const eventId = (await readEventContext()).events[0]!.id;
    const response = await EventCard({ params: Promise.resolve({ eventId }) });
    const bytes = Buffer.from(await response.arrayBuffer());

    expect(sharedSeconds(response)).toBe(eventPageRevalidate);
    // og:image:type is the exported contentType; the response must agree.
    expect(response.headers.get("content-type")).toBe(eventImageType);
    expect(await sharp(bytes).metadata()).toMatchObject({
      format: "jpeg",
      width: 1200,
      height: 630,
    });
    expect(bytes.byteLength).toBeLessThan(150_000);
  });

  it("keeps a job's image as long as its page, and the stand-in an hour", async () => {
    const jobId = jobSlug(
      getPublicJobs(new Date(), await readJobsSnapshot())[0]!,
    );
    const job = await JobCard({ params: Promise.resolve({ jobId }) });
    const unknown = await JobCard({
      params: Promise.resolve({ jobId: "no-such-job" }),
    });

    expect(sharedSeconds(job)).toBe(jobPageRevalidate);
    expect(sharedSeconds(unknown)).toBe(3600);
  });

  it("never keeps an Organization's stand-in image", async () => {
    const read = vi.spyOn(organizations, "findPublicOrganization");
    read.mockRejectedValueOnce(new Error("Firestore is down"));
    const failed = await OrganizationImage({
      params: Promise.resolve({ slug: "example" }),
    });
    read.mockResolvedValueOnce(null);
    const unknown = await OrganizationImage({
      params: Promise.resolve({ slug: "no-such-organization" }),
    });
    read.mockRestore();

    expect(sharedSeconds(failed)).toBe(0);
    expect(sharedSeconds(unknown)).toBe(0);
  });

  it("keeps nothing unless the image asks", () => {
    expect(sharedSeconds(shareCardImage({ kind: "Job", title: "A" }))).toBe(0);
  });
});

describe("the cache rules in next.config", () => {
  it("keep the sitemap an hour, and never a private link's image", async () => {
    const rules = (await nextConfig.headers!()).filter((rule) =>
      rule.headers.some(({ key }) => key === "Cache-Control"),
    );
    const sitemap = rules.find((rule) => rule.source === "/sitemap.xml");

    expect(sitemap?.headers[0]?.value).toBe(
      "public, max-age=0, s-maxage=3600, must-revalidate",
    );
    // An address rule would also cache errors and any image added later under
    // a private link, so images opt in one by one with shareImageCache.
    expect(
      rules.filter((rule) => /opengraph|twitter/u.test(rule.source)),
    ).toEqual([]);
  });

  it("finds no share image under a private link or a signed-in page", () => {
    const app = path.resolve(process.cwd(), "app");
    expect(existsSync(path.join(app, "(link)"))).toBe(true);
    expect(
      globSync("**/{opengraph,twitter}-image*", { cwd: app }).filter((file) =>
        /^\((?:link|profile|authenticated)\)/u.test(file),
      ),
    ).toEqual([]);
  });
});
