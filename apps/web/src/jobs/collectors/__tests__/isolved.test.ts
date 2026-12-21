import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  collectIsolvedHireJobsResult,
  isolvedSitemapJobUrls,
  isolvedStatedPay,
  type IsolvedHireCollectorConfig,
} from "../isolved";
import { normalizeCompensation } from "../../normalize";
import type { CollectorResponse } from "@/lib/http/collectionTypes";
import { allowAllRobots } from "@/lib/http/robots";

const ORIGIN = "https://hospicebuffalojobs.applicantpro.com";
const config: IsolvedHireCollectorConfig = {
  boardUrl: `${ORIGIN}/jobs/`,
  organization: "Hospice & Palliative Care Buffalo",
  organizationAliases: ["Hospice Buffalo"],
};

function sitemap(paths: string[]): string {
  return `<?xml version='1.0' encoding='UTF-8'?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${ORIGIN}/jobs/</loc></url>
${paths.map((path) => `<url><loc>${path}</loc><lastmod>2026-10-21 06:34:13</lastmod></url>`).join("\n")}
</urlset>`;
}

function postingPage(
  id: string,
  locality: string,
  baseSalary?: { currency: string; value: Record<string, string> },
): string {
  const posting = {
    "@context": "http://schema.org/",
    "@type": "JobPosting",
    title: `Nurse ${id}`,
    url: `${ORIGIN}/jobs/${id}.html`,
    description: "<p>Care for patients.</p>",
    identifier: {
      "@type": "PropertyValue",
      name: "Hospice Buffalo",
      sameAs: id,
    },
    datePosted: "2026-10-21 00:00:00",
    validThrough: "2026-11-20 00:00:00T23:59",
    employmentType: "FULL_TIME",
    hiringOrganization: { "@type": "Organization", name: "Hospice Buffalo" },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: locality,
        addressRegion: "NY",
        postalCode: "14227",
        addressCountry: "US",
      },
    },
    baseSalary,
  };
  return `<html><head><script type="application/ld+json">${JSON.stringify(posting)}</script></head><body></body></html>`;
}

function page(body: string, status = 200): CollectorResponse {
  return {
    ok: status < 400,
    status,
    headers: { get: () => String(Buffer.byteLength(body)) },
    text: async () => body,
  };
}

function collect(
  pages: Record<string, CollectorResponse>,
  overrides: Partial<IsolvedHireCollectorConfig> = {},
) {
  const requested: string[] = [];
  const result = collectIsolvedHireJobsResult(
    { ...config, ...overrides },
    {
      robots: allowAllRobots,
      retries: 0,
      fetcher: async (url) => {
        requested.push(url);
        return pages[url] ?? page("not found", 404);
      },
    },
  );
  return { result, requested };
}

describe("isolved Hire / ApplicantPro sitemap boards", () => {
  it("reads each sitemap posting's JSON-LD, with stated pay and calendar dates", async () => {
    const salary = {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: {
        "@type": "QuantitativeValue",
        unitText: "HOUR",
        minValue: "40.00",
        maxValue: "51.00",
      },
    };
    const { result, requested } = collect({
      [`${ORIGIN}/sitemap.xml`]: page(
        sitemap([`${ORIGIN}/jobs/4250448.html`, `${ORIGIN}/jobs/4250470.html`]),
      ),
      [`${ORIGIN}/jobs/4250448.html`]: page(
        postingPage("4250448", "Buffalo", salary),
      ),
      [`${ORIGIN}/jobs/4250470.html`]: page(postingPage("4250470", "Amherst")),
    });
    const collected = await result;
    expect(requested[0]).toBe(`${ORIGIN}/sitemap.xml`);
    expect(collected.status).toBe("complete");
    expect(collected.jobs).toHaveLength(2);
    expect(collected.jobs[0]).toMatchObject({
      externalId: "4250448",
      title: "Nurse 4250448",
      employer: "Hospice & Palliative Care Buffalo",
      url: `${ORIGIN}/jobs/4250448.html`,
      applicationUrl: `${ORIGIN}/jobs/4250448.html`,
      employmentType: "full_time",
      postedAt: "2026-10-21",
      deadline: "2026-11-20",
    });
    expect(collected.jobs[0]?.pay).toBeTruthy();
    // No baseSalary: no pay.
    expect(collected.jobs[1]?.pay ?? null).toBeNull();
    expect(collected.evidence?.sourceTotal).toBe(2);
  });

  it.each([
    // Niagara University and Trocaire College postings, read 2026-12-21.
    ["YEAR", "80,000", "85,000", { min: 80000, max: 85000, period: "year" }],
    ["", "65,000", "70,000", { min: 65000, max: 70000, period: "year" }],
    // Per course: no rate we can name, so only the amounts stand.
    ["OTHER", "927.00", "927.00", { original: "$927", min: null, max: null }],
    [
      "OTHER",
      "1600",
      "1800",
      { original: "$1,600 - $1,800", min: null, max: null },
    ],
  ])(
    "reads baseSalary in %s from %s to %s",
    (unitText, minValue, maxValue, expected) => {
      const pay = isolvedStatedPay(
        postingPage("1", "Buffalo", {
          currency: "USD",
          value: { unitText, minValue, maxValue },
        }),
      );
      expect(normalizeCompensation(pay)).toMatchObject(expected);
    },
  );

  it("drops closed sitemap entries and postings outside WNY", async () => {
    const { result } = collect({
      [`${ORIGIN}/sitemap.xml`]: page(
        sitemap([
          `${ORIGIN}/jobs/1.html`,
          `${ORIGIN}/jobs/2.html`,
          `${ORIGIN}/jobs/3.html`,
          `${ORIGIN}/jobs/3.html`,
          "https://other.applicantpro.com/jobs/9.html",
        ]),
      ),
      [`${ORIGIN}/jobs/1.html`]: page(postingPage("1", "Buffalo")),
      // 2 is taken down (404); 3 is a page without a JobPosting.
      [`${ORIGIN}/jobs/3.html`]: page("<html><body>Closed</body></html>"),
    });
    const collected = await result;
    expect(collected.jobs.map((job) => job.externalId)).toEqual(["1"]);
    expect(collected.goneDetails.map((failure) => failure.externalId)).toEqual([
      "2",
    ]);
    expect(collected.status).toBe("complete");

    const scoped = collect({
      [`${ORIGIN}/sitemap.xml`]: page(sitemap([`${ORIGIN}/jobs/5.html`])),
      [`${ORIGIN}/jobs/5.html`]: page(postingPage("5", "Rochester")),
    });
    const outside = await scoped.result;
    expect(outside.jobs).toEqual([]);
    expect(outside.evidence?.outOfScopeCount).toBe(1);
  });

  it("fails the source when the sitemap cannot be read, and bounds the reads", async () => {
    const failed = await collect({}).result;
    expect(failed.status).toBe("failed");
    expect(failed.failures[0]).toMatchObject({
      kind: "listing",
      httpStatus: 404,
    });

    const ids = ["1", "2", "3"];
    const bounded = collect(
      {
        [`${ORIGIN}/sitemap.xml`]: page(
          sitemap(ids.map((id) => `${ORIGIN}/jobs/${id}.html`)),
        ),
        ...Object.fromEntries(
          ids.map((id) => [
            `${ORIGIN}/jobs/${id}.html`,
            page(postingPage(id, "Buffalo")),
          ]),
        ),
      },
      { maxJobs: 2 },
    );
    const truncated = await bounded.result;
    expect(truncated.jobs).toHaveLength(2);
    expect(truncated.truncated).toBe(true);
    expect(bounded.requested).toHaveLength(3);
  });

  it("refuses a board outside the isolved and ApplicantPro domains", async () => {
    await expect(
      collectIsolvedHireJobsResult({ boardUrl: "https://evil.example.com" }),
    ).rejects.toThrow("Invalid isolved Hire tenant");
    expect(isolvedSitemapJobUrls(sitemap([]), ORIGIN)).toEqual([]);
  });
});
