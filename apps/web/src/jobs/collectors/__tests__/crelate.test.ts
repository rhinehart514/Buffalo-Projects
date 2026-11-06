import "@/lib/http/testRobots";

import { normalizeJobPosting } from "../../normalize";

import { collectCrelateJobsResult } from "../crelate";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

const config = { tenant: "agency", organization: "Actual Agency" };
const item = (id = "1", location = "Buffalo, NY", extra = "") =>
  `<item><title>Engineer</title><guid>${id}</guid><link>https://jobs.crelate.com/portal/agency/job/${id}</link><c:location>${location}</c:location>${extra}</item>`;
const rss = (items = "") =>
  `<rss xmlns:c="urn:tenant"><channel>${items}</channel></rss>`;
const options = (body: string, detailExtra = ""): CollectorFetchOptions => ({
  fetcher: async (url) => ({
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length"
          ? String(new TextEncoder().encode(body).byteLength)
          : null,
    },
    text: async () =>
      url.endsWith("/rss")
        ? body
        : `<script type="application/ld+json">${JSON.stringify({
            "@type": "JobPosting",
            title: "Engineer",
            url,
            ...JSON.parse(detailExtra || "{}"),
          })}</script>`,
  }),
  robots: { check: async () => ({ allowed: true, rule: null }) },
});

describe("Crelate tenant RSS", () => {
  it("withholds a canonical out-of-region location and broadens conflicting local towns", async () => {
    for (const [city, region, expected] of [
      ["Chicago", "IL", 0],
      ["Amherst", "NY", 1],
    ] as const) {
      const result = await collectCrelateJobsResult(
        config,
        options(
          rss(item()),
          JSON.stringify({
            jobLocation: {
              "@type": "Place",
              address: {
                "@type": "PostalAddress",
                addressLocality: city,
                addressRegion: region,
                addressCountry: "US",
              },
            },
          }),
        ),
      );
      expect(result.jobs).toHaveLength(expected);
      if (expected) {
        expect(normalizeJobPosting(result.jobs[0]!).location.city).toBeNull();
      } else {
        expect(result.status).toBe("failed");
      }
    }
  });
  it("keeps a date-only deadline open through its Buffalo calendar day", async () => {
    const fetchOptions = options(
      rss(item()),
      JSON.stringify({ validThrough: "2026-11-04" }),
    );
    const sameDay = await collectCrelateJobsResult(config, {
      ...fetchOptions,
      now: new Date("2026-11-05T02:00:00Z"),
    });
    expect(sameDay.jobs[0]?.deadline).toBe("2026-11-04");
    const nextDay = await collectCrelateJobsResult(config, {
      ...fetchOptions,
      now: new Date("2026-11-05T06:00:00Z"),
    });
    expect(nextDay.jobs).toHaveLength(0);
  });
  it("reads namespace-local fields, preserves agency attribution and source pay, and leaves dates unknown", async () => {
    const result = await collectCrelateJobsResult(
      config,
      options(
        rss(
          item(
            "1",
            "Buffalo, NY",
            "<c:salary>$25 per hour</c:salary><description>Anonymous client</description>",
          ),
        ),
      ),
    );
    expect(result.status).toBe("complete");
    expect(result.jobs[0]).toMatchObject({
      externalId: "1",
      employer: "Actual Agency",
      postedAt: null,
      pay: "$25 per hour",
      source: { sourceType: "staffing-agency" },
    });
  });
  it("distinguishes valid empty RSS from malformed XML and missing channel", async () => {
    expect(
      (await collectCrelateJobsResult(config, options(rss()))).status,
    ).toBe("complete");
    for (const body of ["<rss>", "<rss/>", "<html><channel/></html>"]) {
      expect(
        (await collectCrelateJobsResult(config, options(body))).status,
      ).toBe("failed");
    }
  });
  it("deduplicates IDs and counts the complete national inventory before regional admission", async () => {
    const result = await collectCrelateJobsResult(
      config,
      options(
        rss(
          item() + item() + item("2", "Buffalo, MN") + item("3", "Batavia, NY"),
        ),
      ),
    );
    expect(result.jobs).toHaveLength(2);
    expect(result.evidence).toMatchObject({
      sourceTotal: 4,
      outOfScopeCount: 1,
    });
  });
  it("keeps good rows on mixed malformed inventories without claiming completeness or zero", async () => {
    const result = await collectCrelateJobsResult(
      config,
      options(rss(item() + "<item><title>Broken</title></item>")),
    );
    expect(result.status).toBe("partial");
    expect(result.jobs).toHaveLength(1);
    expect(
      (await collectCrelateJobsResult(config, options(rss("<item/>")))).status,
    ).toBe("failed");
  });
  it("uses URL identity without a GUID and source dates only", async () => {
    const result = await collectCrelateJobsResult(
      config,
      options(
        rss(
          item()
            .replace("<guid>1</guid>", "")
            .replace(
              "</item>",
              "<pubDate>2026-11-03T12:00:00Z</pubDate></item>",
            ),
        ),
      ),
    );
    expect(result.jobs[0]?.externalId).toBe(result.jobs[0]?.url);
    expect(result.jobs[0]?.postedAt).toBe("2026-11-03T12:00:00.000Z");
  });
  it("withholds precise locality when the description and feed disagree", async () => {
    const result = await collectCrelateJobsResult(
      config,
      options(
        rss(
          item(
            "1",
            "Buffalo, NY",
            "<description>Position in Amherst, NY.</description>",
          ),
        ),
      ),
    );
    const normalized = normalizeJobPosting(result.jobs[0]!);
    expect(normalized.location.city).toBeNull();
    expect(normalized.location.display).toBe("Western New York");
    expect(result.jobs[0]?.location).toMatchObject({
      display: "Western New York",
      city: null,
    });
  });
  it("withholds source-expired RSS entries and preserves detail dates", async () => {
    const expired = await collectCrelateJobsResult(
      config,
      options(
        rss(item()),
        JSON.stringify({ validThrough: "2000-01-01T00:00:00Z" }),
      ),
    );
    expect(expired.jobs).toHaveLength(0);
    expect(expired.status).toBe("complete");
    expect(expired.evidence?.staleRejectedCount).toBe(1);
    const current = await collectCrelateJobsResult(
      config,
      options(
        rss(item()),
        JSON.stringify({
          datePosted: "2026-11-03T12:00:00Z",
          validThrough: "2099-01-01T00:00:00Z",
        }),
      ),
    );
    expect(current.jobs[0]).toMatchObject({
      postedAt: "2026-11-03T12:00:00.000Z",
      deadline: "2099-01-01T00:00:00.000Z",
    });
  });
  it("does not mistake HTTP200 or detail failure for verified inventory", async () => {
    const missing = await collectCrelateJobsResult(config, {
      ...options(rss(item())),
      fetcher: async (url) => ({
        ok: true,
        status: 200,
        headers: {
          get: () =>
            String(
              new TextEncoder().encode(
                url.endsWith("/rss") ? rss(item()) : "<h1>Apply</h1>",
              ).byteLength,
            ),
        },
        text: async () =>
          url.endsWith("/rss") ? rss(item()) : "<h1>Apply</h1>",
      }),
    });
    expect(missing.status).toBe("failed");
    expect(missing.jobs).toHaveLength(0);
    expect(missing.detailFailures).toHaveLength(1);
    const invalidDate = await collectCrelateJobsResult(
      config,
      options(rss(item()), JSON.stringify({ validThrough: "not a date" })),
    );
    expect(invalidDate.status).toBe("failed");
    expect(invalidDate.jobs).toHaveLength(0);
  });
  it("accepts case-insensitive tenant slugs but rejects a different tenant", async () => {
    expect(
      (
        await collectCrelateJobsResult(
          { ...config, tenant: "AGENCY" },
          options(rss(item())),
        )
      ).jobs,
    ).toHaveLength(1);
    const mismatch = await collectCrelateJobsResult(
      { ...config, tenant: "other" },
      options(rss(item())),
    );
    expect(mismatch.jobs).toHaveLength(0);
    expect(mismatch.status).toBe("failed");
    expect(mismatch.detailFailures[0]?.code).toBe("unapproved_host");
  });
  it("reports transport failure and uncollected pagination", async () => {
    expect(
      (
        await collectCrelateJobsResult(config, {
          ...options(""),
          fetcher: async () => {
            throw new Error("offline");
          },
          retries: 0,
        })
      ).status,
    ).toBe("failed");
    expect(
      (
        await collectCrelateJobsResult(
          config,
          options(rss('<link rel="next" href="?page=2"/>')),
        )
      ).truncated,
    ).toBe(true);
  });
});
