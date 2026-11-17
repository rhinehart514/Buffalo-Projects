import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  collectMyCivilServiceJobsResult,
  myCivilServiceRows,
} from "../mycivilservice";

import type {
  CollectorFetcher,
  CollectorResponse,
} from "@/lib/http/collectionTypes";

function gridRow(id: string, title: string, deadline: string) {
  return `<div class="row">
  <div class="col-md-7"><a target="_blank" class="skipajax" href="/main/show_announcement/${id}">${title}</a></div>
  <div class="col-md-3">${deadline}</div>
  <div class="col-md-2"><a href="/public_users/sign_in"><button type="button" id="login_${id}">Login</button></a></div>
</div>`;
}

function gridSection(heading: string, labels: string[], rows: string[]) {
  return `<div class="row banner"><div class="col-md-12"><div>${heading}</div></div></div>
<div class="row table-header"><div class="col-md-12"><div class="row">
${labels.map((label) => `<div class="col-md-3">${label}</div>`).join("")}
</div></div></div>
<div class="row table-detail"><div class="col-md-12">${rows.join("\n")}</div></div>`;
}

/** Trimmed from cattco-portal.mycivilservice.com/post/jobopps, 2026-11-17. */
const GRID_PAGE = `<html><body><div id="content"><div class="container-fluid">
${gridSection(
  "Continuous Recruitment Exams",
  ["Exam #", "Exam Name (click to view announcement)", "Type", "Apply"],
  [
    `<div class="row"><div class="col-md-2">76</div><div class="col-md-6"><a href="/main/show_announcement/76">HEAD NURSE / NURSE SUPERVISOR</a></div><div class="col-md-2">CR</div></div>`,
  ],
)}
${gridSection(
  "Current Opportunities with Cattaraugus County",
  ["Job Name (click to view job description)", "Application Deadline", "Apply"],
  [
    gridRow("891", "CLEANER (Part-time)", "N/A"),
    gridRow("1525", "CLEANER- Part Time at Olean Pines", "11/18/2026"),
  ],
)}
</div></div><div id="footer"><h4>Contact Us</h4></div></body></html>`;

/** Trimmed from niagara-portal.mycivilservice.com/jobopps, 2026-11-17. */
const TABLE_PAGE = `<html><body><div id="content">
<h2>Current Vacancies</h2>
<h3 class="portalcategory">Job Postings - Niagara County</h3>
<table style="width:100%;">
  <tr>
    <th class="nctbhead">Job Title<br>(click to view posting)</th>
    <th class="nctbhead">Department</th>
    <th class="nctbhead">Application Deadline</th>
    <th class="nctbhead">Apply Online</th>
  </tr>
  <tr>
    <td><a target="_blank" class="skipajax" href="/default/show_accountment/50110">ACCOUNT CLERICAL II (HELP PROGRAM) #10208</a></td>
    <td align="center">NCO-SOCIAL SERVICES</td>
    <td align="center">11/26/26</td>
    <td align="center"><a href="/default/apply?id=4790">Apply</a></td>
  </tr>
  <tr class="nctr"><td colspan="6"></td></tr>
  <tr>
    <td><a target="_blank" class="skipajax" href="/default/show_accountment/50108">CLERICAL I #10185</a></td>
    <td align="center">NCO-SOCIAL SERVICES</td>
    <td align="center">11/26/26</td>
    <td align="center">
  <tr class="nctr"><td colspan="6"></td></tr>
</table>
<h3 class="portalcategory">Job Postings - Municipalities</h3>
<table style="width:100%;">
  <tr>
    <th class="nctbhead">Job Title<br>(click to view posting)</th>
    <th class="nctbhead">Municipality</th>
    <th class="nctbhead">Application Deadline</th>
    <th class="nctbhead">Apply Online</th>
  </tr>
  <tr>
    <td><a href="/default/show_accountment/50200">LABORER</a></td>
    <td align="center">TOWN OF WHEATFIELD</td>
    <td align="center">12/01/26</td>
    <td align="center"></td>
  </tr>
</table>
<h3 class="portalcategory">Job Postings - Employee Only</h3>
<table style="width:100%;">
  <tr><th>Name</th><th>Department</th><th>Application Deadline</th></tr>
  <tr><td><a href="/default/show_accountment/49849">QUALIFIED INCUMBENT EXAM (QIE)</a></td><td>ALL</td><td>12/31/26</td></tr>
</table>
</div></body></html>`;

function fetcherFor(body: string) {
  const urls: string[] = [];
  const fetcher: CollectorFetcher = async (url) => {
    urls.push(url);
    const response: CollectorResponse = {
      ok: true,
      status: 200,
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

describe("myCivilServiceRows", () => {
  it("files grid rows under their banner, with cells keyed by column", () => {
    const rows = myCivilServiceRows(GRID_PAGE);
    expect(rows.map((row) => [row.section, row.id])).toEqual([
      ["Continuous Recruitment Exams", "76"],
      ["Current Opportunities with Cattaraugus County", "891"],
      ["Current Opportunities with Cattaraugus County", "1525"],
    ]);
    expect(rows[2]?.cells).toMatchObject({
      "application deadline": "11/18/2026",
    });
  });

  it("files table rows under their heading, including rows the page left unclosed", () => {
    const rows = myCivilServiceRows(TABLE_PAGE);
    expect(rows.map((row) => [row.section, row.id, row.title])).toEqual([
      [
        "Job Postings - Niagara County",
        "50110",
        "ACCOUNT CLERICAL II (HELP PROGRAM) #10208",
      ],
      ["Job Postings - Niagara County", "50108", "CLERICAL I #10185"],
      ["Job Postings - Municipalities", "50200", "LABORER"],
      [
        "Job Postings - Employee Only",
        "49849",
        "QUALIFIED INCUMBENT EXAM (QIE)",
      ],
    ]);
  });
});

describe("collectMyCivilServiceJobsResult", () => {
  it("reads the opening sections and leaves the exam announcements out", async () => {
    const { fetcher, urls } = fetcherFor(GRID_PAGE);
    const result = await collectMyCivilServiceJobsResult(
      {
        portalUrl: "https://cattco-portal.mycivilservice.com/post/jobopps",
        organization: "Cattaraugus County",
        location: "Cattaraugus County, NY",
        sections: { "Current Opportunities with Cattaraugus County": null },
      },
      { fetcher },
    );
    expect(urls).toEqual([
      "https://cattco-portal.mycivilservice.com/post/jobopps",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toMatchObject({
      sourceTotal: 2,
      outOfScopeCount: 1,
    });
    expect(result.jobs).toEqual([
      expect.objectContaining({
        externalId: "891",
        title: "CLEANER (Part-time)",
        employer: "Cattaraugus County",
        url: "https://cattco-portal.mycivilservice.com/main/show_announcement/891",
        location: "Cattaraugus County, NY",
        deadline: null,
        pay: null,
        description: null,
      }),
      expect.objectContaining({ externalId: "1525", deadline: "2026-11-18" }),
    ]);
  });

  it("names a municipality's posting for the municipality the row states", async () => {
    const { fetcher } = fetcherFor(TABLE_PAGE);
    const result = await collectMyCivilServiceJobsResult(
      {
        portalUrl: "https://niagara-portal.mycivilservice.com/jobopps",
        organization: "Niagara County",
        location: "Niagara County, NY",
        sections: {
          "Job Postings - Niagara County": null,
          "Job Postings - Municipalities": null,
        },
      },
      { fetcher },
    );
    expect(
      result.jobs.map((posting) => [
        posting.externalId,
        posting.employer,
        posting.deadline,
      ]),
    ).toEqual([
      ["50110", "Niagara County", "2026-11-26"],
      ["50108", "Niagara County", "2026-11-26"],
      ["50200", "TOWN OF WHEATFIELD", "2026-12-01"],
    ]);
    expect(result.evidence?.outOfScopeCount).toBe(1);
  });

  it("fails when a configured section disappears instead of reading it as empty", async () => {
    const { fetcher } = fetcherFor(GRID_PAGE);
    const result = await collectMyCivilServiceJobsResult(
      {
        portalUrl: "https://cattco-portal.mycivilservice.com/post/jobopps",
        location: "Cattaraugus County, NY",
        sections: { "Current Job Openings": null },
      },
      { fetcher },
    );
    expect(result.status).toBe("failed");
    expect(result.failures[0]).toMatchObject({ code: "invalid_response" });
  });
});
