import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  civicPlusDate,
  civicPlusRows,
  collectCivicPlusJobsResult,
} from "../civicplus";

import type {
  CollectorFetcher,
  CollectorResponse,
} from "@/lib/http/collectionTypes";

function job(
  category: string,
  id: string,
  slug: string,
  title: string,
  stated: string,
) {
  return `<input type='hidden' id="CategoryID.${id}" name="CategoryID.${id}" value='${category}' />
 <div class="job">
<h3><a id="jobTitle_${id}" href="/Jobs.aspx?UniqueId=${category}&From=All&CommunityJobs=False&JobID=${slug}-${id}">${title}</a></h3>
<span id="jobStartDate_${id}" style="display:none;">11/4/2026 8:00:00 AM</span>
<span>${stated}</span><p>(1) ${title} JOIN OUR TEAM AND DISCOVER...&nbsp;<a href="/Jobs.aspx?UniqueId=${category}&amp;JobID=${slug}-${id}">Full&nbsp;Description</a></p>
</div>`;
}

function category(id: string, heading: string, jobs: string[]) {
  return `<div id="cat${id}" class="listing">
<input type='hidden' id="RssBehaviorAddItems.${id}" value='0' />
<h2 class="active" data-cp-toggle="collapse" aria-controls="${id}">
${heading}		</h2>
<div id="${id}">${jobs.join("\n")}</div></div>`;
}

/** Trimmed from wyomingcountyny.gov/Jobs.aspx and cityofbataviany.gov/jobs.aspx, 2026-11-17. */
const PAGE = `<html><body><div class="jobsListingContent">
<div id="divJobContentListingDetails" class="contentMain selfClear">
<div class="detailPanel">
${category("102", "Others", [
  job(
    "102",
    "1322",
    "Director-of-Tourism",
    "Director of Tourism &amp; Marketing: Wyoming County Chamber of Commerce (1) Full Time",
    "Posted November 10, 2026 8:00 AM |  Open Until Filled",
  ),
])}
${category("100", "All Other County Departments", [
  job(
    "100",
    "710",
    "Secretary-II-Department-of-Social-Servic",
    "Secretary II: Department of Social Services (1) Full Time",
    "Posted November 4, 2026 8:00 AM |  Open Until Filled",
  ),
])}
${category("99", "Wyoming County Community Health System", [
  job(
    "99",
    "1104",
    "Activity-Leader-1-Full-Time",
    "Activity Leader (1) Full Time",
    "Posted October 20, 2026 |  Closes December 2, 2026 5:00 PM",
  ),
])}
</div></div></div></body></html>`;

function fetcherFor(body: string, status = 200) {
  const urls: string[] = [];
  const fetcher: CollectorFetcher = async (url) => {
    urls.push(url);
    const response: CollectorResponse = {
      ok: status < 400,
      status,
      headers: {
        get: (name) =>
          name.toLowerCase() === "content-length"
            ? String(Buffer.byteLength(body))
            : null,
      },
      text: async () => body,
    };
    return response;
  };
  return { fetcher, urls };
}

const CONFIG = {
  jobsUrl: "https://www.wyomingcountyny.gov/Jobs.aspx",
  organization: "Wyoming County",
  location: "Wyoming County, NY",
  categories: {
    "100": null,
    "99": "Wyoming County Community Health System",
  },
};

describe("civicPlusDate", () => {
  it("reads the module's written dates and nothing else", () => {
    expect(civicPlusDate("Posted November 4, 2026 8:00 AM ")).toBe(
      "2026-11-04",
    );
    expect(civicPlusDate(" Closes December 2, 2026 5:00 PM")).toBe(
      "2026-12-02",
    );
    expect(civicPlusDate("Open Until Filled")).toBeNull();
    expect(civicPlusDate("Smarch 4, 2026")).toBeNull();
  });
});

describe("civicPlusRows", () => {
  it("reads every posting with its category, posted and closing dates", () => {
    expect(civicPlusRows(PAGE)).toEqual([
      expect.objectContaining({ id: "1322", categoryId: "102" }),
      {
        id: "710",
        categoryId: "100",
        category: "All Other County Departments",
        title: "Secretary II: Department of Social Services (1) Full Time",
        href: "/Jobs.aspx?UniqueId=100&From=All&CommunityJobs=False&JobID=Secretary-II-Department-of-Social-Servic-710",
        postedAt: "2026-11-04",
        deadline: null,
      },
      expect.objectContaining({
        id: "1104",
        category: "Wyoming County Community Health System",
        postedAt: "2026-10-20",
        deadline: "2026-12-02",
      }),
    ]);
  });
});

describe("collectCivicPlusJobsResult", () => {
  it("reads only the configured categories, each for its own employer, from one request", async () => {
    const { fetcher, urls } = fetcherFor(PAGE);
    const result = await collectCivicPlusJobsResult(CONFIG, { fetcher });
    expect(urls).toEqual(["https://www.wyomingcountyny.gov/Jobs.aspx"]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toMatchObject({
      sourceTotal: 2,
      outOfScopeCount: 1,
    });
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "710",
        employer: "Wyoming County",
        url: "https://www.wyomingcountyny.gov/Jobs.aspx?UniqueId=100&From=All&CommunityJobs=False&JobID=Secretary-II-Department-of-Social-Servic-710",
        location: "Wyoming County, NY",
        description: null,
        pay: null,
        postedAt: "2026-11-04",
        deadline: null,
      }),
      expect.objectContaining({
        externalId: "1104",
        employer: "Wyoming County Community Health System",
        deadline: "2026-12-02",
      }),
    ]);
  });

  it("reads every category when none are configured", async () => {
    const { fetcher } = fetcherFor(PAGE);
    const result = await collectCivicPlusJobsResult(
      { ...CONFIG, categories: undefined },
      { fetcher },
    );
    expect(result.jobs.map((posting) => posting.externalId)).toEqual([
      "1322",
      "710",
      "1104",
    ]);
  });

  it("fails rather than reading a page that is not the jobs module", async () => {
    const { fetcher } = fetcherFor("<html><body>Page moved</body></html>");
    const result = await collectCivicPlusJobsResult(CONFIG, { fetcher });
    expect(result.status).toBe("failed");
    expect(result.failures[0]).toMatchObject({ code: "invalid_response" });
  });

  it("records an HTTP failure on the listing", async () => {
    const { fetcher } = fetcherFor("", 404);
    const result = await collectCivicPlusJobsResult(CONFIG, {
      fetcher,
      retries: 0,
    });
    expect(result.status).toBe("failed");
    expect(result.failures[0]).toMatchObject({ code: "http", httpStatus: 404 });
  });
});
