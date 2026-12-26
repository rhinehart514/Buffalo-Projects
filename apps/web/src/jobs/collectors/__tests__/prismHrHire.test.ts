import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { collectPrismHrHireJobsResult, prismHrFeed } from "../prismHrHire";

import type { CollectorResponse } from "@/lib/http/collectionTypes";
import { HostThrottle } from "@/lib/http/hostThrottle";

const ORIGIN = "https://dyouville-university.prismhr-hire.com";
const FEED = `${ORIGIN}/api/rss.xml`;
const CLERK = `${ORIGIN}/job/1073940/business-office-accounting-clerk`;
const DEAN = `${ORIGIN}/job/1048725/oakville-ontario-campus-dean-and-principal`;
const config = {
  boardUrl: ORIGIN,
  organization: "D'Youville University",
};

/** Trimmed from the live feed, front page and posting page (2026-12-25). */
const item = (title: string, link: string, location: string | null) =>
  `<item><title>${title}</title><link>${link}</link><description>&lt;strong&gt;Summary&lt;/strong&gt; Short…</description><category/>${
    location === null ? "<location/>" : `<location>${location}</location>`
  }<media:description type="html"><![CDATA[<p>Full text</p>]]></media:description></item>`;
const clerkItem = item(
  "Business Office - Accounting Clerk",
  CLERK,
  "Buffalo, NY",
);
const deanItem = item(
  "Oakville, Ontario Campus - Dean and Principal",
  DEAN,
  "Oakville, Ontario, Canada",
);
const feed = (...items: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>D'Youville University Jobs</title><link>${ORIGIN}</link><description>Open positions</description>${items.join("")}</channel></rss>`;
const board = (...urls: string[]) =>
  `<html><body>${urls
    .map((url) => `<a href="${new URL(url).pathname}"><h2>Opening</h2></a>`)
    .join("")}<a href="/api/rss.xml">Subscribe via RSS</a></body></html>`;
const detail = (url = CLERK, extra: Record<string, string> = {}) =>
  `<html><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: "Business Office - Accounting Clerk",
    url,
    datePosted: "2026-11-06T11:47:25-05:00",
    description:
      "<p><strong>Summary</strong></p><p>The Accounting Clerk will support the accounting team.</p>",
    directApply: true,
    hiringOrganization: {
      "@type": "Organization",
      name: "D'Youville University",
      sameAs: "https://www.dyu.edu/",
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Buffalo",
        addressRegion: "NY",
        addressCountry: "US",
      },
    },
    baseSalary: {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: {
        "@type": "QuantitativeValue",
        minValue: 45000,
        maxValue: 50000,
        unitText: "YEAR",
      },
    },
    ...extra,
  })}</script></html>`;

/** Serves pages by URL; anything else is the board's own 404. */
function read(
  pages: Record<string, string>,
  overrides: Partial<typeof config> & { maxJobs?: number } = {},
) {
  const requested: string[] = [];
  const result = collectPrismHrHireJobsResult(
    { ...config, ...overrides },
    {
      retries: 0,
      throttle: new HostThrottle(() => ({ concurrency: 1, minIntervalMs: 0 })),
      fetcher: async (url): Promise<CollectorResponse> => {
        requested.push(url);
        const body =
          pages[url] ?? '{"errors":["That listing is no longer valid."]}';
        const status = url in pages ? 200 : 404;
        return {
          ok: status === 200,
          status,
          headers: { get: () => String(Buffer.byteLength(body)) },
          text: async () => body,
        };
      },
    },
  );
  return result.then((value) => ({ ...value, requested }));
}

describe("PrismHR Hiring boards", () => {
  it("reads a posting's own words, date and pay, and skips one placed elsewhere", async () => {
    const result = await read({
      [FEED]: feed(clerkItem, deanItem),
      [`${ORIGIN}/`]: board(CLERK, DEAN),
      [CLERK]: detail(),
    });
    expect(result.status).toBe("complete");
    expect(result.requested).not.toContain(DEAN);
    expect(result.evidence).toMatchObject({
      sourceTotal: 2,
      outOfScopeCount: 1,
    });
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "1073940",
        title: "Business Office - Accounting Clerk",
        employer: "D'Youville University",
        url: CLERK,
        postedAt: "2026-11-06",
        deadline: null,
        location: expect.objectContaining({ city: "Buffalo", region: "NY" }),
        pay: expect.objectContaining({
          min: 45000,
          max: 50000,
          period: "year",
        }),
        description: expect.stringContaining("support the accounting team"),
      }),
    ]);
  });

  it("leaves pay null when the posting states none", async () => {
    const result = await read({
      [FEED]: feed(clerkItem),
      [`${ORIGIN}/`]: board(CLERK),
      [CLERK]: detail(CLERK, { baseSalary: undefined }),
    });
    expect(result.jobs[0]?.pay).toBeNull();
  });

  it("reads a posting the feed places nowhere, and keeps it only if its page says WNY", async () => {
    const pages = {
      [FEED]: feed(item("Clerk", CLERK, null)),
      [`${ORIGIN}/`]: board(CLERK),
    };
    const local = await read({ ...pages, [CLERK]: detail() });
    expect(local.jobs).toHaveLength(1);
    const unplaced = await read({
      ...pages,
      [CLERK]: detail(CLERK, { jobLocation: undefined }),
    });
    expect(unplaced.jobs).toHaveLength(0);
    expect(unplaced.evidence?.outOfScopeCount).toBe(1);
  });

  it("reports a feed shorter than the board, and a read past the cap, as truncated", async () => {
    const pages = { [FEED]: feed(clerkItem), [CLERK]: detail() };
    const short = await read({ ...pages, [`${ORIGIN}/`]: board(CLERK, DEAN) });
    expect(short).toMatchObject({ status: "partial", truncated: true });
    expect(short.evidence?.sourceTotal).toBe(2);

    const second = `${ORIGIN}/job/1020066/school-of-nursing-adjunct`;
    const capped = await read(
      {
        ...pages,
        [FEED]: feed(clerkItem, item("Adjunct", second, "Buffalo, NY")),
        [`${ORIGIN}/`]: board(CLERK, second),
      },
      { maxJobs: 1 },
    );
    expect(capped).toMatchObject({ status: "partial", truncated: true });
    expect(capped.jobs).toHaveLength(1);
  });

  it("counts a closed posting as gone, not as a failure", async () => {
    const result = await read({
      [FEED]: feed(clerkItem),
      [`${ORIGIN}/`]: board(CLERK),
    });
    expect(result.status).toBe("complete");
    expect(result.jobs).toHaveLength(0);
    expect(result.goneDetails).toHaveLength(1);
  });

  it("tells an empty board from a missing or broken one", async () => {
    const empty = await read({ [FEED]: feed(), [`${ORIGIN}/`]: board() });
    expect(empty).toMatchObject({ status: "complete", jobs: [] });
    expect((await read({})).status).toBe("failed");
    expect((await read({ [FEED]: "<html><body/></html>" })).status).toBe(
      "failed",
    );
    const notABoard = await read({
      [FEED]: feed(),
      [`${ORIGIN}/`]: "<html>Just a moment</html>",
    });
    expect(notABoard.status).toBe("failed");
  });

  it("fails a posting page without its own JobPosting", async () => {
    for (const body of ["<h1>Apply</h1>", detail(DEAN)]) {
      const result = await read({
        [FEED]: feed(clerkItem),
        [`${ORIGIN}/`]: board(CLERK),
        [CLERK]: body,
      });
      expect(result.status).toBe("failed");
      expect(result.detailFailures).toHaveLength(1);
    }
  });

  it("refuses another company's posting and links off the board", async () => {
    const other = await read({
      [FEED]: feed(clerkItem),
      [`${ORIGIN}/`]: board(CLERK),
      [CLERK]: detail(CLERK, { hiringOrganization: { name: "Acme" } }),
    });
    expect(other.jobs).toHaveLength(0);
    expect(other.detailFailures[0]?.code).toBe("organization_mismatch");
    expect(
      prismHrFeed(
        feed(item("Clerk", "https://evil.example/job/1/x", "Buffalo, NY")),
        ORIGIN,
      ),
    ).toEqual({ listings: [], invalid: 1 });
    await expect(
      collectPrismHrHireJobsResult({ boardUrl: "https://www.prismhr.com" }),
    ).rejects.toThrow("Invalid PrismHR Hiring board");
  });
});
