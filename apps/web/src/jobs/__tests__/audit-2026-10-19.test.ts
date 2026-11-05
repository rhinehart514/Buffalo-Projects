import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

/**
 * One regression per erroneous record the 2026-10-19 trust audit found
 * (founder/trust/audit-2026-10-19.md). Fixtures are the live sources as read
 * that day, trimmed.
 */

import {
  BUFFALO_STATE_8518_PAGE,
  CENTIVO_ASHBY_PAGE,
  TEGNA_PHOTOJOURNALIST,
  TOPS_FULL_TIME_TITLE_RSS_ITEM,
  TOPS_NO_TYPE_RSS_ITEM,
  TOPS_STORE_ASSOCIATE_RSS_ITEM,
  topsPostingFromRssItem,
  UB_65071_SALARY,
  UB_DECIMAL_SALARY,
  WEST_HERR_ACCOUNTANT_PAY,
} from "../__fixtures__/audit-2026-10-19";
import { collectGreenhouseJobsResult } from "../collectors/greenhouse";
import { linkedPosting } from "../collectors/linkedDescription";
import { postingPageFacts } from "../collectors/peopleadmin";
import { collectSuccessFactorsRssJobsResult } from "../collectors/successfactors";
import { successFactorsSearchPage } from "../collectors/__tests__/feedFixtures";
import type { CollectorFetcher } from "../collectors/types";
import { publishedJob, sourceFieldPay } from "../facts";
import { jobPostingStructuredData } from "../jobPostingStructuredData";
import { normalizeCompensation, normalizeJobPosting } from "../normalize";
import { PLAUSIBLE_PAY, isPlausiblePay } from "../payPlausibility";
import type { Compensation, PublishedJob } from "../schema";
import { statedEmploymentType } from "../statedEmploymentType";
import { employerStatedPay } from "../trust";

import { compactPay } from "@/map/compactPay";
import { formatBuffaloDate } from "@/time/buffaloDate";

function textResponse(body: string) {
  return {
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length"
          ? String(new TextEncoder().encode(body).byteLength)
          : null,
    },
    text: async () => body,
  };
}

function serving(pages: Record<string, string>): CollectorFetcher {
  return async (url) => {
    const body = pages[url];
    if (body === undefined) {
      throw new Error(`unexpected fetch ${url}`);
    }
    return textResponse(body);
  };
}

const CHECKED_AT = "2026-10-19T11:17:10.495Z";

function published(
  compensation: Compensation | null,
  pay: PublishedJob["facts"]["pay"] = null,
): PublishedJob {
  const job = publishedJob(
    normalizeJobPosting({
      sourceId: "audit",
      externalId: "1",
      title: "Role",
      employer: "Employer",
      applicationUrl: "https://example.com/jobs/1",
      postedAt: "2026-10-01",
    }),
    CHECKED_AT,
    "checked-at-source",
  );
  return { ...job, compensation, facts: { ...job.facts, pay } };
}

// ━━━ 1. Employment type ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("employment type the source states (audit rows 10, 19, 25, 29, 30, 47, 53, 59)", () => {
  it("reads Tops' part-time openings, a Full-time title, and leaves an unstated one unknown", async () => {
    const postings = [
      TOPS_STORE_ASSOCIATE_RSS_ITEM,
      TOPS_FULL_TIME_TITLE_RSS_ITEM,
      TOPS_NO_TYPE_RSS_ITEM,
    ].map(topsPostingFromRssItem);
    const pages = new Map(
      postings.map((posting) => [posting.url, posting.page]),
    );
    const fetcher: CollectorFetcher = async (url) =>
      textResponse(
        pages.get(url) ??
          successFactorsSearchPage(
            3,
            postings.map((posting) => posting.row),
          ),
      );
    const result = await collectSuccessFactorsRssJobsResult(
      {
        siteUrl: "https://careers.northeastgrocery.com/Tops",
        sourceId: "tops",
        organization: "Tops Friendly Markets",
      },
      { fetcher },
    );
    const types = result.jobs.map((raw) => {
      const job = normalizeJobPosting(raw);
      return [job.externalId, job.employmentType];
    });
    expect(types).toEqual([
      ["1244499700", "part_time"],
      ["1439202900", "full_time"],
      // "Salary: $17.00 - $18.00" and no schedule: never guessed.
      ["1433628100", "unknown"],
    ]);
  });

  it("reads TEGNA's Greenhouse 'Employee Type' metadata", async () => {
    const result = await collectGreenhouseJobsResult(
      { boardToken: "tegnainc", sourceId: "wgrz" },
      {
        fetcher: serving({
          "https://boards-api.greenhouse.io/v1/boards/tegnainc/jobs?content=true":
            JSON.stringify({
              jobs: [TEGNA_PHOTOJOURNALIST],
              meta: { total: 1 },
            }),
        }),
      },
    );
    expect(result.jobs[0]?.employmentType).toBe("full_time");
    expect(normalizeJobPosting(result.jobs[0]!).employmentType).toBe(
      "full_time",
    );
  });

  it("keeps the employment type from the Ashby posting 43North links to (Centivo)", async () => {
    const link =
      "https://jobs.ashbyhq.com/centivo/65ee4f56-cca2-4754-b69b-c6660bb16c3d";
    await expect(
      linkedPosting(link, { fetcher: serving({ [link]: CENTIVO_ASHBY_PAGE }) }),
    ).resolves.toMatchObject({ employmentType: "full_time" });
  });

  it("keeps the Greenhouse metadata type for a linked posting", async () => {
    const api =
      "https://boards-api.greenhouse.io/v1/boards/tegnainc/jobs/5152224007?content=true";
    await expect(
      linkedPosting(
        "https://boards.greenhouse.io/tegnainc/jobs/5152224007?gh_jid=5152224007",
        { fetcher: serving({ [api]: JSON.stringify(TEGNA_PHOTOJOURNALIST) }) },
      ),
    ).resolves.toMatchObject({ employmentType: "full_time" });
  });
});

describe("statedEmploymentType", () => {
  it("reads explicit statements, with the words", () => {
    expect(
      statedEmploymentType(
        "Captain - Atrium Banquet",
        "This is considered a part-time position because we cannot guarantee 40 hours every week.",
      ),
    ).toEqual({
      value: "part_time",
      quote: "This is considered a part-time position",
    });
    expect(
      statedEmploymentType("Account Executive", "**Job Type:** Full-Time "),
    ).toMatchObject({ value: "full_time" });
    expect(
      statedEmploymentType(
        "Broadcast Engineer",
        "WGRZ-TV Buffalo seeks a full-time **Broadcast Engineer** to join the Technology team.",
      ),
    ).toMatchObject({ value: "full_time" });
    expect(
      statedEmploymentType(
        "Clinical Assistant Professor; Pediatric Surgery",
        "This full-time position will be based at our major affiliated teaching hospital.",
      ),
    ).toMatchObject({ value: "full_time" });
    expect(statedEmploymentType("Staff Pharmacist- Part Time", null)).toEqual({
      value: "part_time",
      quote: "Staff Pharmacist- Part Time",
    });
  });

  it("never reads boilerplate, asides, ranges or other fields as the type", () => {
    for (const text of [
      // Tops: a career-path aside, not this role.
      "Tops has a history of promoting from within and all full-time positions are posted internally first.",
      // TEGNA benefits copy.
      "TEGNA offers two medical plan options for full and part-time employees.",
      "Our 401(k) program offers full, part-time and temporary employees the opportunity to contribute.",
      // UB: a range, and an either-or.
      "This position could range from a part-time to full-time position (negotiable).",
      "These non-tenure track assignments will be filled as full-time or part-time positions depending on operational needs.",
      "Our 52 full-time and 89 volunteer faculty members provide care.",
      "Position Type: Faculty",
      "Job Type: Varies",
      "Position Type: International Sales",
    ]) {
      expect(statedEmploymentType("Role", text)).toBeNull();
    }
  });

  it("states nothing when the posting contradicts itself", () => {
    expect(
      statedEmploymentType(
        "Full-Time Bakery Manager",
        "We are accepting applications for current and future part-time openings.",
      ),
    ).toBeNull();
    expect(
      statedEmploymentType("Pharmacist - Per Diem/ Part Time", null),
    ).toBeNull();
  });

  it("lets a hiring-system field outrank the posting's prose", () => {
    expect(
      normalizeJobPosting({
        sourceId: "s",
        externalId: "1",
        title: "Cleaner, Residential Custodial Services",
        employmentType: "full_time",
        description:
          "We are looking to fill current and future part time openings.",
      }).employmentType,
    ).toBe("full_time");
  });
});

// ━━━ 2. Pay sanity ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("pay sanity (audit rows 34, 44; whole-board West Herr and UB)", () => {
  it("reads decimals after thousands separators", () => {
    expect(normalizeCompensation(WEST_HERR_ACCOUNTANT_PAY)).toMatchObject({
      original: WEST_HERR_ACCOUNTANT_PAY,
      min: 62_353.2,
      max: 65_000,
      period: "year",
    });
    expect(normalizeCompensation(UB_DECIMAL_SALARY)).toMatchObject({
      min: 20_951.4,
      max: 21_600,
      period: "year",
    });
  });

  it("treats UB's '$0.00' salary field as no pay at all", () => {
    expect(
      normalizeCompensation(`Salary Range: ${UB_65071_SALARY}`),
    ).toBeNull();
    expect(
      normalizeJobPosting({
        sourceId: "ub",
        externalId: "65071",
        ...postingPageFacts(
          `<table><tr><th>Salary Range</th><td>${UB_65071_SALARY}</td></tr></table>`,
        ),
      }).compensation,
    ).toBeNull();
  });

  it("keeps the employer's words but no amounts when no rate could be that", () => {
    expect(normalizeCompensation("Salary Range: $62 - $353.20")).toMatchObject({
      original: "Salary Range: $62 - $353.20",
      min: null,
      max: null,
    });
  });

  it("documents the bounds per unit", () => {
    expect(PLAUSIBLE_PAY.hour).toEqual([5, 500]);
    expect(PLAUSIBLE_PAY.year).toEqual([10_000, 5_000_000]);
    expect(isPlausiblePay(0, 0, "year")).toBe(false);
    expect(isPlausiblePay(62, 353.2, "year")).toBe(false);
    expect(isPlausiblePay(30.29, 35.1, "hour")).toBe(true);
    expect(isPlausiblePay(4_500, null, "hour")).toBe(false);
    // One range, not two: the top is at most ten times the bottom.
    expect(isPlausiblePay(16, 450, "hour")).toBe(false);
    expect(isPlausiblePay(2_000, null, "semester")).toBe(true);
  });

  it("never stores or sends $0 or a misparsed range as structured salary", () => {
    const zero: Compensation = {
      original: "Salary Range: $0.00",
      currency: "USD",
      min: 0,
      max: 0,
      period: "year",
      provenance: "unknown",
      annualMin: 0,
      annualMax: 0,
      annualization: "not_available",
    };
    expect(sourceFieldPay(zero)).toBeNull();
    // The 10/19 snapshot still holds these facts; the page must not send them.
    for (const value of [
      { min: 0, max: 0 },
      { min: 62, max: 353.2 },
    ]) {
      const job = published(
        { ...zero, original: WEST_HERR_ACCOUNTANT_PAY, ...value },
        {
          value: { ...value, period: "year", currency: "USD" },
          quote: null,
          origin: "source-field",
        },
      );
      const structured = jobPostingStructuredData(
        job,
        "https://buffaloprojects.com/jobs/role",
        "<p>Role.</p>",
        null,
      );
      expect(structured).not.toBeNull();
      expect(structured?.baseSalary).toBeUndefined();
    }
  });

  it("shows 'Pay not posted' for UB's $0, and West Herr's quote as written", () => {
    const zero: Compensation = {
      original: "Salary Range: $0.00",
      currency: "USD",
      min: 0,
      max: 0,
      period: "year",
      provenance: "unknown",
      annualMin: 0,
      annualMax: 0,
      annualization: "not_available",
    };
    expect(
      employerStatedPay(
        published(zero, {
          value: { min: 0, max: 0, period: "year", currency: "USD" },
          quote: "Salary Range: $0.00",
          origin: "source-field",
        }),
      ),
    ).toBeNull();
    const refreshed = normalizeCompensation(WEST_HERR_ACCOUNTANT_PAY);
    expect(
      employerStatedPay(published(refreshed, sourceFieldPay(refreshed))),
    ).toBe(WEST_HERR_ACCOUNTANT_PAY);
  });
});

// ━━━ 3. Pay that is not a rate ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("posted pay that is not a rate (audit row 9, Buffalo State 8518)", () => {
  const facts = postingPageFacts(BUFFALO_STATE_8518_PAGE);

  it("keeps the employer's text and the stated part-time FTE", () => {
    expect(facts).toMatchObject({
      employmentType: "part_time",
      postedAt: "2025-07-01",
      pay: { original: "Salary Range: $4,500 per 3 credit hour course" },
    });
  });

  it("shows it in the employer's words, never as a rate or structured salary", () => {
    const posting = normalizeJobPosting({
      sourceId: "buffalo-state",
      externalId: "8518",
      title: "Lecturer 10 Months (Pool Posting)",
      applicationUrl: "https://jobs.buffalostate.edu/postings/8518",
      ...facts,
    });
    expect(posting.compensation).toMatchObject({
      original: "Salary Range: $4,500 per 3 credit hour course",
      min: null,
      max: null,
      period: "unknown",
    });
    const job = publishedJob(posting, CHECKED_AT, "checked-at-source");
    expect(job.facts.pay).toBeNull();
    const shown = employerStatedPay(job);
    expect(shown).toBe(
      "Salary Range: $4,500 per 3 credit hour course (employer’s wording)",
    );
    // The map's one-line pay must not turn it into "$4.5K/hr".
    expect(compactPay(shown!)).toBe(shown);
    expect(
      jobPostingStructuredData(
        job,
        "https://buffaloprojects.com/jobs/lecturer",
        "<p>Lecturer.</p>",
        null,
      )?.baseSalary,
    ).toBeUndefined();
  });
});

// ━━━ 4. Date-only posted dates ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("date-only posted dates (audit rows 10, 16, 19)", () => {
  it("renders a source's calendar date as that date in Buffalo", () => {
    // Tops 1433628100: RSS "Thu, 24 Sep 2026 0:00:00 GMT".
    expect(formatBuffaloDate("2026-09-24T00:00:00.000Z")).toBe(
      "September 24, 2026",
    );
    // Centivo via 43North: Consider timeStamp; Ashby datePosted 2026-10-05.
    expect(formatBuffaloDate("2026-10-05T00:00:00Z")).toBe("October 5, 2026");
    expect(formatBuffaloDate("2026-10-12T00:00:00+00:00")).toBe(
      "October 12, 2026",
    );
  });

  it("still converts a real instant to Buffalo time", () => {
    expect(formatBuffaloDate("2026-10-19T03:00:00Z")).toBe("October 18, 2026");
    expect(formatBuffaloDate("2026-10-18T07:00:00.000Z")).toBe(
      "October 18, 2026",
    );
  });
});
