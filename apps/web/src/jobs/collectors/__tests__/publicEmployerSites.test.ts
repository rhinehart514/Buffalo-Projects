import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { AUTOMATED_COLLECTOR_CONFIGS } from "../../collectorConfigs";
import {
  collectErieCountyJobsResult,
  erieCountyPay,
  erieCountyRows,
} from "../erieCounty";
import {
  collectNftaJobsResult,
  nftaDate,
  nftaListings,
  nftaNotice,
} from "../nfta";

import type { CollectorResponse } from "@/lib/http/collectionTypes";
import { CAREER_SITE_HOSTS } from "@/lib/http/hostThrottle";
import { allowAllRobots } from "@/lib/http/robots";

function page(body: string, status = 200): CollectorResponse {
  return {
    ok: status < 400,
    status,
    headers: { get: () => String(Buffer.byteLength(body)) },
    text: async () => body,
  };
}

function fetchOptions(pages: Record<string, CollectorResponse>) {
  const requested: string[] = [];
  return {
    requested,
    options: {
      robots: allowAllRobots,
      retries: 0,
      fetcher: async (url: string) => {
        requested.push(url);
        return pages[url] ?? page("gone", 410);
      },
    },
  };
}

describe("NFTA job notices", () => {
  const LIST = "https://jobs.nfta.example/jobPosts.aspx";
  const listPage = `<html><body><table>
    <tr><td><h2>*PAID CDL TRAINING* GUARANTEED 40 WORKED HOURS</h2></td>
      <td><a class="btnJobs" href='job.aspx?id=733'>View Details</a></td></tr>
    <tr><td><h2>Administrative Assistant</h2></td>
      <td><a class="btnJobs" href='job.aspx?id=825'>View Details</a></td></tr>
    <tr><td><a href='job.aspx?id=825'>View Details</a></td></tr>
  </table></body></html>`;

  function notice(fields: {
    title: string;
    titleDescription: string;
    jobNumber: string;
    posted: string;
    deadline: string;
    pay?: string;
    payLabel?: string;
    hours?: string;
  }): string {
    return `<html><body><section id="main"><div itemscope itemtype="http://schema.org/JobPosting">
      <h2 itemprop="name">${fields.title}</h2>
      <table id="table_job_notice">
        <tr><th>Title Description:</th><td itemprop="title">${fields.titleDescription}</td></tr>
        <tr><th>Date Posted:</th><td itemprop="datePosted">${fields.posted}</td></tr>
        <tr><th>Deadline:</th><td itemprop="validThrough">${fields.deadline}</td></tr>
        <tr><th>Job Number:</th><td itemprop="identifier">${fields.jobNumber}</td></tr>
        <tr><th>Branch:</th><td itemprop="jobLocation"><span itemprop="name">GRANTS</span>
          <div itemprop="address"><meta itemprop="streetAddress" content="181 Ellicott St."></meta>
          <meta itemprop="addressLocality" content="Buffalo"></meta>
          <meta itemprop="addressRegion" content="NY"></meta>
          <meta itemprop="postalCode" content="14203"></meta></div></td></tr>
        ${fields.pay ? `<tr><th>${fields.payLabel ?? "Hourly Rate"}:</th><td>${fields.pay}</td></tr>` : ""}
        ${fields.hours ? `<tr><th>Hours:</th><td itemprop="workHours">${fields.hours}</td></tr>` : ""}
      </table>
      <div id="ctl00_phMain_divJobDuties"><h4>WORK OBJECTIVE:</h4>Operating buses.</div>
      <div id="ctl00_phMain_divJobNote"><h4>NOTE:</h4>Send an application.<br />Equal opportunity employer.</div>
    </div></section></body></html>`;
  }

  const bus = notice({
    title: "*PAID CDL TRAINING* GUARANTEED 40 WORKED HOURS",
    titleDescription: "FULL-TIME BUS OPERATOR",
    jobNumber: "BUS OPERATOR",
    posted: "9/29/2026",
    deadline: "Until FIlled",
    pay: "Starting Rate:$22.27 Full Rate $32.37",
    hours: "FULL TIME - AS ASSIGNED",
  });
  const assistant = notice({
    title: "Administrative Assistant",
    titleDescription: "",
    jobNumber: "176-26-N",
    posted: "10/13/2026",
    deadline: "10/31/26",
    pay: "Starting at $22.81",
  });
  const config = {
    adapter: "nfta-job-notices" as const,
    canonicalSourceId: "nfta-fixture",
    organization: "Niagara Frontier Transportation Authority",
    listUrl: LIST,
  };

  it("reads each notice's stated fields", async () => {
    const { options, requested } = fetchOptions({
      [LIST]: page(listPage),
      "https://jobs.nfta.example/job.aspx?id=733": page(bus),
      "https://jobs.nfta.example/job.aspx?id=825": page(assistant),
    });
    const result = await collectNftaJobsResult(config, options);
    expect(result.status).toBe("complete");
    expect(requested).toHaveLength(3);
    const [driver, clerk] = result.jobs;
    expect(driver).toMatchObject({
      externalId: "733",
      // The banner headline is not the title; the notice's own title is.
      title: "FULL-TIME BUS OPERATOR",
      employer: "Niagara Frontier Transportation Authority",
      pay: "Starting Rate:$22.27 Full Rate $32.37",
      employmentType: "full_time",
      postedAt: "2026-09-29",
      deadline: null,
      location: { city: "Buffalo", region: "NY", postalCode: "14203" },
    });
    expect(driver?.description).toContain("Operating buses.");
    expect(driver?.description).toContain("NOTE:\nSend an application.");
    expect(clerk).toMatchObject({
      externalId: "825",
      title: "Administrative Assistant",
      pay: "Starting at $22.81",
      postedAt: "2026-10-13",
      deadline: "2026-10-31",
    });
  });

  it("states no pay a notice does not state", () => {
    const parsed = nftaNotice(
      notice({
        title: "Police Chief",
        titleDescription: "",
        jobNumber: "1",
        posted: "2/1/2022",
        deadline: "2/22/2022",
      }),
    );
    expect(parsed).toMatchObject({ pay: null, hours: null });
  });

  it("lists each notice once and reads dates only when they are dates", () => {
    expect(nftaListings(listPage).map((listing) => listing.id)).toEqual([
      "733",
      "825",
    ]);
    expect(nftaDate("10/31/26")).toBe("2026-10-31");
    expect(nftaDate("9/29/2026")).toBe("2026-09-29");
    expect(nftaDate("Until Filled")).toBeNull();
    expect(nftaDate("13/40/2026")).toBeNull();
  });

  it("fails a list that is not a list instead of reading zero openings", async () => {
    const { options } = fetchOptions({ [LIST]: page("<html>moved</html>") });
    const result = await collectNftaJobsResult(config, options);
    expect(result.status).toBe("failed");
    expect(result.jobs).toEqual([]);
    expect(result.failures[0]).toMatchObject({ code: "invalid_response" });
  });

  it("keeps the notices it read when one notice fails", async () => {
    const { options } = fetchOptions({
      [LIST]: page(listPage),
      "https://jobs.nfta.example/job.aspx?id=733": page("oops", 500),
      "https://jobs.nfta.example/job.aspx?id=825": page(assistant),
    });
    const result = await collectNftaJobsResult(config, options);
    expect(result.status).toBe("partial");
    expect(result.jobs.map((job) => job.externalId)).toEqual(["825"]);
    expect(result.detailFailures).toHaveLength(1);
  });

  it("reports a page that is not a notice as a failed detail", async () => {
    const { options } = fetchOptions({
      [LIST]: page(listPage),
      "https://jobs.nfta.example/job.aspx?id=733": page("<html>login</html>"),
      "https://jobs.nfta.example/job.aspx?id=825": page(assistant),
    });
    const result = await collectNftaJobsResult(config, options);
    expect(result.status).toBe("partial");
    expect(result.detailFailures[0]).toMatchObject({
      code: "invalid_response",
      externalId: "733",
    });
  });

  it("is paced as a career site", () => {
    const hosts = AUTOMATED_COLLECTOR_CONFIGS.filter(
      (source) => source.adapter === "nfta-job-notices",
    ).map((source) => new URL(source.listUrl).hostname);
    expect(hosts).not.toHaveLength(0);
    for (const host of hosts) {
      expect(CAREER_SITE_HOSTS.has(host)).toBe(true);
    }
  });
});

describe("Erie County job postings", () => {
  const LIST = "https://county.example/employment/job-postings";
  function row(cells: {
    type?: string;
    href: string;
    title: string;
    dept?: string;
    place?: string;
    salary?: string;
    dates?: string;
  }): string {
    return `<tr>
      <td class="views-field-field-exam-type">${cells.type ?? "Notice of Vacancy"}</td>
      <td class="views-field-title"><a href="${cells.href}">${cells.title}</a></td>
      <td>${cells.dept ?? "Social Services"}</td>
      <td>${cells.place ?? "95 Franklin Street, Buffalo NY 14202"}</td>
      <td>${cells.salary ?? "Starting annual salary: $43,370"}</td>
      <td>${cells.dates ?? "-"}</td></tr>`;
  }
  const head = `<thead><tr><th>Exam Type</th><th>Title</th><th>Department</th><th>Location</th><th>Salary</th><th>Application Deadline</th></tr></thead>`;
  const table = (rows: string[]) =>
    `<html><body><table class="table cols-6">${head}<tbody>${rows.join("")}</tbody></table></body></html>`;
  const listPage = table([
    row({
      href: "https://www.governmentjobs.com/careers/erieco/jobs/5550533/account-clerk?pagetype=transferJobs",
      title: "Account Clerk",
      dates:
        '<time datetime="2026-11-16T12:00:00Z">November 16, 2026</time> - <time datetime="2026-11-26T12:00:00Z">November 26, 2026</time>',
    }),
    row({
      href: "https://county.example/employment/posting/registered-nurse-rn",
      title: "Registered Nurse (RN)",
      type: "Continuous Recruitment",
      dept: "Sheriff",
      place: "Buffalo, NY and Alden, NY",
      salary: "$80,080 – $100,976 Annually",
    }),
    row({
      href: "https://www.ecmc.edu/careers/",
      title: "Health Care Positions",
      dept: "Erie County Medical Center",
      salary: "Salaries Vary",
    }),
    row({
      href: "https://www.governmentjobs.com/careers/erieco/jobs/5550533/account-clerk?page=3",
      title: "Account Clerk",
    }),
  ]);
  const nurse = `<html><body><div class="field--name-field-description"><p><strong>Department:</strong> Sheriff</p><ul><li>Provides nursing care</li><li>Keeps records</li></ul></div></body></html>`;
  const config = {
    adapter: "erie-county-job-postings" as const,
    canonicalSourceId: "erie-county-fixture",
    organization: "Erie County",
    listUrl: LIST,
  };

  it("reads County rows and leaves other employers' rows out", async () => {
    const { options, requested } = fetchOptions({
      [LIST]: page(listPage),
      "https://county.example/employment/posting/registered-nurse-rn":
        page(nurse),
    });
    const result = await collectErieCountyJobsResult(config, options);
    expect(result.status).toBe("complete");
    expect(result.evidence).toMatchObject({
      sourceTotal: 2,
      outOfScopeCount: 1,
    });
    // The NEOGOV board disallows every crawler: its pages are never fetched.
    expect(requested).toEqual([
      LIST,
      "https://county.example/employment/posting/registered-nurse-rn",
    ]);
    const [clerk, nurseJob] = result.jobs;
    expect(clerk).toMatchObject({
      externalId: "5550533",
      title: "Account Clerk",
      employer: "Erie County",
      url: "https://www.governmentjobs.com/careers/erieco/jobs/5550533/account-clerk",
      location: "95 Franklin Street, Buffalo NY 14202",
      description: null,
      postedAt: "2026-11-16",
      deadline: "2026-11-26",
      pay: {
        original: "Starting annual salary: $43,370",
        min: 43370,
        max: null,
        period: "year",
      },
    });
    expect(nurseJob).toMatchObject({
      externalId: "registered-nurse-rn",
      pay: "$80,080 – $100,976 Annually",
      postedAt: null,
      deadline: null,
    });
    expect(nurseJob?.description).toBe(
      "Department: Sheriff\nProvides nursing care\nKeeps records",
    );
  });

  it("states no pay for a row that gives none", () => {
    expect(erieCountyPay("Salaries Vary")).toBeNull();
    expect(erieCountyPay(null)).toBeNull();
    expect(erieCountyPay("$97,625 – $142,391 Annually")).toBe(
      "$97,625 – $142,391 Annually",
    );
    expect(erieCountyPay("Starting: $25.175/Hourly")).toMatchObject({
      min: 25.175,
      max: null,
      period: "hour",
    });
  });

  it("fails a table that lost its columns instead of reading zero openings", async () => {
    const { options } = fetchOptions({
      [LIST]: page(
        "<html><table><thead><tr><th>Name</th></tr></thead></table></html>",
      ),
    });
    const result = await collectErieCountyJobsResult(config, options);
    expect(result.status).toBe("failed");
    expect(result.failures[0]).toMatchObject({ code: "invalid_response" });
    expect(() => erieCountyRows("<html></html>", LIST)).toThrow(/columns/u);
  });

  it("keeps the rows it read when a notice page fails", async () => {
    const { options } = fetchOptions({
      [LIST]: page(listPage),
      "https://county.example/employment/posting/registered-nurse-rn": page(
        "x",
        500,
      ),
    });
    const result = await collectErieCountyJobsResult(config, options);
    expect(result.status).toBe("partial");
    expect(result.jobs.map((job) => job.externalId)).toEqual(["5550533"]);
    expect(result.detailFailures[0]).toMatchObject({
      externalId: "registered-nurse-rn",
    });
  });

  it("is paced as a career site", () => {
    const hosts = AUTOMATED_COLLECTOR_CONFIGS.filter(
      (source) => source.adapter === "erie-county-job-postings",
    ).map((source) => new URL(source.listUrl).hostname);
    expect(hosts).not.toHaveLength(0);
    for (const host of hosts) {
      expect(CAREER_SITE_HOSTS.has(host)).toBe(true);
    }
  });
});
