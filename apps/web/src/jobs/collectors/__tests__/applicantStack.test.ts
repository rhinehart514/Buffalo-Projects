import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  type ApplicantStackCollectorConfig,
  applicantStackOpenings,
  collectApplicantStackJobsResult,
} from "../applicantStack";
import { readSource } from "../../accuracy/sourceRead";
import { normalizeJobPosting } from "../../normalize";
import type { CollectorResponse } from "@/lib/http/collectionTypes";
import { hostLimit, HostThrottle } from "@/lib/http/hostThrottle";
import { allowAllRobots } from "@/lib/http/robots";

const ORIGIN = "https://buffaloschools.applicantstack.com";
const COACH = "a2gaqkz2h8lc";
const CLERK = "a2gaqkzxw9vo";
const config: ApplicantStackCollectorConfig = {
  boardUrl: ORIGIN,
  organization: "Buffalo Public Schools",
};

/** The openings table of buffaloschools.applicantstack.com, cut to `ids`. */
function openings(ids: string[], total = ids.length): string {
  return `<div id="ascontent"><a href="${ORIGIN}/x/myaccount">My Account</a>
<table id="data-table" class="as_mobile_hide_rth displaytable" width="100%"><thead><tr><th class="sortable" onclick="dosort(0)">Title</th><th>Department</th><th>Location</th></tr></thead><tbody>${ids
    .map(
      (id) =>
        `<tr class="oddrow"><td class=""><a href="${ORIGIN}/x/detail/${id}">Title ${id}</a></td><td class="">Other</td><td class="">School Location</td></tr>`,
    )
    .join("")}</tbody></table>
<div style="margin-top: 6px"><div class="tablepager">Showing 1 - ${ids.length} of ${total}</div></div></div>`;
}

function posting(
  title: string,
  locality = "BUFFALO",
  region = "NY",
  structuredTitle = title,
): string {
  const jobPosting = {
    "@context": "http://schema.org/",
    "@type": "JobPosting",
    datePosted: "2026-12-11T09:27:48-05:00",
    description:
      "<div><b><u>JOB SUMMARY</u>:&nbsp;</b><br />\nThe position is responsible for coaching student athletes.</div>\n<p><u>SALARY</u>: As per the current BTF contract.</p>",
    hiringOrganization: {
      "@type": "Organization",
      name: "Buffalo Public Schools",
      logo: "http://public.applicantstack.com",
    },
    identifier: {
      "@type": "PropertyValue",
      name: "Buffalo Public Schools",
      value: COACH,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressCountry: "USA",
        addressRegion: region,
        addressLocality: locality,
      },
    },
    title: structuredTitle,
  };
  return `<html><body><div id="contenttitle" style="clear:both">${title}</div><script type="application/ld+json">\n${JSON.stringify(jobPosting).replaceAll("/", "\\/")}\n</script></body></html>`;
}

function page(body: string, status = 200): CollectorResponse {
  return {
    ok: status < 400,
    status,
    headers: { get: () => String(Buffer.byteLength(body)) },
    text: async () => body,
  };
}

async function collect(
  pages: Record<string, CollectorResponse>,
  overrides: Partial<ApplicantStackCollectorConfig> = {},
) {
  const requested: string[] = [];
  const result = await collectApplicantStackJobsResult(
    { ...config, ...overrides },
    {
      robots: allowAllRobots,
      retries: 0,
      // The live five-second gap is checked below, not waited out here.
      throttle: new HostThrottle(() => ({ concurrency: 1, minIntervalMs: 0 })),
      fetcher: async (url) => {
        requested.push(url);
        return pages[url] ?? page("Invalid URL", 404);
      },
    },
  );
  return { result, requested };
}

const LIST = `${ORIGIN}/x/openings`;
const detail = (id: string) => `${ORIGIN}/x/detail/${id}`;

describe("ApplicantStack boards", () => {
  it("reads every listed opening from its own page", async () => {
    const { result, requested } = await collect({
      [LIST]: page(openings([COACH, CLERK])),
      [detail(COACH)]: page(posting("Assistant Coach - Boys Baseball")),
      [detail(CLERK)]: page(posting("Account Clerk Typist")),
    });
    expect(requested).toEqual([LIST, detail(COACH), detail(CLERK)]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toMatchObject({
      sourceTotal: 2,
      outOfScopeCount: 0,
    });
    expect(result.jobs[0]).toMatchObject({
      externalId: COACH,
      title: "Assistant Coach - Boys Baseball",
      employer: "Buffalo Public Schools",
      url: detail(COACH),
      applicationUrl: detail(COACH),
      postedAt: "2026-12-11",
      deadline: null,
      location: { city: "BUFFALO", region: "NY" },
    });
    expect(result.jobs[0]!.description).toContain("coaching student athletes");
    expect(result.jobs[0]!.pay ?? null).toBeNull();
  });

  it("shows the page's title and place where the structured data differs", async () => {
    const bus = posting(
      "Bus Aide 2026 - 2027 School Year  RB #25-509",
      "Buffalo, NY",
      "NY",
      "Bus Aide 2025 - 2026 School Year  RB 25-509",
    );
    const { result } = await collect({
      [LIST]: page(openings([COACH])),
      [detail(COACH)]: page(bus),
    });
    expect(result.jobs[0]).toMatchObject({
      title: "Bus Aide 2026 - 2027 School Year RB #25-509",
      location: { raw: "Buffalo, NY", city: "Buffalo", region: "NY" },
    });

    const [job] = result.jobs;
    const read = await readSource(
      { ...normalizeJobPosting(job!) },
      {
        robots: allowAllRobots,
        retries: 0,
        throttle: new HostThrottle(() => ({
          concurrency: 1,
          minIntervalMs: 0,
        })),
        fetcher: async () => page(bus),
      },
    );
    expect(read).toMatchObject({
      kind: "posting",
      posting: {
        via: "json-ld",
        titles: ["Bus Aide 2026 - 2027 School Year RB #25-509"],
      },
    });
  });

  it("leaves out a posting that states a place outside WNY, unless the board is all local", async () => {
    const pages = {
      [LIST]: page(openings([COACH])),
      [detail(COACH)]: page(posting("Coach", "ALBANY")),
    };
    const { result } = await collect(pages);
    expect(result.jobs).toEqual([]);
    expect(result.evidence).toMatchObject({ outOfScopeCount: 1 });
    expect(
      (await collect(pages, { localInventory: true })).result.jobs,
    ).toHaveLength(1);
  });

  it("counts a 404 posting as taken down, not as a failed read", async () => {
    const { result } = await collect({
      [LIST]: page(openings([COACH, CLERK])),
      [detail(COACH)]: page(posting("Coach")),
    });
    expect(result.status).toBe("complete");
    expect(result.jobs).toHaveLength(1);
    expect(result.goneDetails).toMatchObject([{ externalId: CLERK }]);
  });

  it("reports a posting page without a JobPosting", async () => {
    const { result } = await collect({
      [LIST]: page(openings([COACH, CLERK])),
      [detail(COACH)]: page(posting("Coach")),
      [detail(CLERK)]: page("<html><body>Maintenance</body></html>"),
    });
    expect(result.status).toBe("partial");
    expect(result.detailFailures).toMatchObject([
      { externalId: CLERK, code: "invalid_response" },
    ]);
  });

  it("fails on a page without the openings table, never an empty success", async () => {
    for (const listing of [
      page("<html><body>Maintenance</body></html>"),
      page("", 500),
    ]) {
      const { result } = await collect({ [LIST]: listing });
      expect(result.status).toBe("failed");
      expect(result.failures).toHaveLength(1);
      expect(result.evidence).toMatchObject({ sourceTotal: null });
    }
  });

  it("is truncated when the board counts more openings than it was read for", async () => {
    const pages = {
      [LIST]: page(openings([COACH], 120)),
      [detail(COACH)]: page(posting("Coach")),
    };
    const { result } = await collect(pages);
    expect(result).toMatchObject({ status: "partial", truncated: true });
    expect(result.jobs).toHaveLength(1);
    expect(result.evidence).toMatchObject({ sourceTotal: 120 });

    const capped = await collect(
      { ...pages, [LIST]: page(openings([COACH, CLERK])) },
      { maxJobs: 1 },
    );
    expect(capped.result.truncated).toBe(true);
    expect(capped.requested).not.toContain(detail(CLERK));
  });

  it("reads only this tenant's posting links, each once", () => {
    const html = openings([COACH, COACH]).replace(
      "</tbody>",
      `<tr><td><a href="https://other.applicantstack.com/x/detail/zzz">Other</a></td></tr></tbody>`,
    );
    expect(applicantStackOpenings(html, ORIGIN).postings).toEqual([
      { id: COACH, url: detail(COACH) },
    ]);
  });

  it("refuses a board outside the vendor's tenants and keeps its crawl delay", async () => {
    await expect(
      collect({}, { boardUrl: "https://www.applicantstack.com" }),
    ).rejects.toThrow("Invalid ApplicantStack tenant");
    expect(hostLimit(new URL(ORIGIN).hostname).minIntervalMs).toBe(5_000);
  });
});
