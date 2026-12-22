import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { publishedDescriptions } from "../descriptions";
import { descriptionMarkdown } from "../description";
import { publishedJob } from "../facts";
import { jobPostingStructuredData } from "../jobPostingStructuredData";
import { normalizeJobPosting } from "../normalize";
import { descriptionHtml } from "../publishedDescriptions";
import type { PublishedJob } from "../schema";
import type { RawJobPosting } from "../types";

const PAGE_URL = "https://buffaloprojects.com/jobs/cnc-machinist";

function job(overrides: RawJobPosting = {}): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      sourceId: "test-source",
      externalId: "cnc-1",
      title: "CNC Machinist II",
      employer: "Test Employer",
      applicationUrl: "https://example.com/jobs/cnc-1",
      location: "Buffalo, NY",
      postedAt: "2026-09-20",
      freshness: "current",
      ...overrides,
    }),
    "2026-09-25T12:00:00.000Z",
    "checked-at-source",
  );
}

describe("job descriptions", () => {
  it("reads plain text, HTML, and escaped HTML as Markdown", () => {
    expect(descriptionMarkdown("  Run the line.  ")).toBe("Run the line.");
    expect(descriptionMarkdown("<p>Run the <b>line</b>.</p>")).toBe(
      "Run the **line**.",
    );
    expect(
      descriptionMarkdown(
        "&lt;ul&gt;&lt;li&gt;Lift 50 lb&lt;/li&gt;&lt;/ul&gt;",
      ),
    ).toBe("*   Lift 50 lb");
  });

  it("drops images, with the paragraph or link that held only them", () => {
    expect(
      descriptionHtml(
        "[![Logo](https://example.com/logo.png)](https://example.com)\n\nRun the ![](https://example.com/x.gif) line.",
      ),
    ).not.toMatch(/<img|<a|<p>\s*<\/p>/u);
    expect(descriptionHtml("Run the [line](https://example.com).")).toContain(
      'href="https://example.com"',
    );
  });

  it("keeps earlier text only for jobs still published without new text", () => {
    const previous = [
      { id: "kept", text: "Earlier text." },
      { id: "replaced", text: "Old text." },
      { id: "gone", text: "Closed role." },
    ];
    expect(
      publishedDescriptions(
        [
          { id: "kept", description: null },
          { id: "replaced", description: "New text." },
          { id: null, description: "No id." },
          { id: "empty", description: "   " },
        ],
        previous,
      ),
    ).toEqual([
      { id: "kept", text: "Earlier text." },
      { id: "replaced", text: "New text." },
    ]);
  });

  it("renders Markdown without source markup and below the page's headings", () => {
    const html = descriptionHtml(
      "# About us\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n- Weekends",
    );
    expect(html).toContain("<h4>About us</h4>");
    expect(html).toContain("<li>Weekends</li>");
    expect(html).not.toMatch(/<script|<img|onerror/u);
  });

  it("reads two bold runs with nothing between them as one", () => {
    expect(descriptionHtml("**Position Overview****:**")).toBe(
      "<p><strong>Position Overview:</strong></p>",
    );
  });

  it("keeps the posting's heading levels in order, with none skipped", () => {
    const html = descriptionHtml("### Duties\n\nCook.\n\n##### Pay\n\n$19.");
    expect(html).toContain("<h4>Duties</h4>");
    expect(html).toContain("<h5>Pay</h5>");
    expect(html).not.toContain("<h6>");
  });

  it("strips link and image URLs whose scheme is not http, https, or mailto", () => {
    const html = descriptionHtml(
      [
        "[a](JaVaScRiPt:alert(1))",
        "[b](&#106;avascript:alert(2))",
        "[c](<  javascript:alert(3)>)",
        "[d](data:text/html,<b>x</b>)",
        "![e](vbscript:msgbox)",
        "[apply](https://example.com/apply)",
        "[mail](mailto:jobs@example.com)",
        "[rel](/jobs/1)",
      ].join("\n\n"),
    );
    expect(html).not.toMatch(/javascript|vbscript|data:/iu);
    expect(html).toContain('href="https://example.com/apply"');
    expect(html).toContain('href="mailto:jobs@example.com"');
    expect(html).toContain('href="/jobs/1"');
    expect(html).toContain(">a</a>");
  });

  it("drops unsafe hrefs when collected HTML becomes Markdown", () => {
    const markdown = descriptionMarkdown(
      '<p><a href=" JaVa&#x09;ScRiPt:alert(1)">bad</a> <a href="https://ok.example/">ok</a></p>',
    );
    expect(markdown).not.toMatch(/script/iu);
    expect(markdown).toContain("[ok](https://ok.example/)");
  });
});

describe("JobPosting structured data", () => {
  it("is withheld when the source sent no description", () => {
    expect(jobPostingStructuredData(job(), PAGE_URL, null, null)).toBeNull();
  });

  it("is withheld when the posting date is not a calendar date", () => {
    expect(
      jobPostingStructuredData(
        job({ postedAt: "Posted 30+ Days Ago" }),
        PAGE_URL,
        "<p>Run the line.</p>",
        null,
      ),
    ).toBeNull();
  });

  it("describes an on-site role with its place, pay, and employer", () => {
    const structured = jobPostingStructuredData(
      job({
        employmentType: "full_time",
        compensation: "$24.50 - $29.00 per hour",
      }),
      PAGE_URL,
      "<p>Run the line.</p>",
      {
        "@id": "https://buffaloprojects.com/organizations/test#organization",
        name: "Test Employer",
        url: "https://buffaloprojects.com/organizations/test",
      },
    );
    expect(structured).toMatchObject({
      "@type": "JobPosting",
      description: "<p>Run the line.</p>",
      datePosted: expect.stringContaining("2026-09-20"),
      hiringOrganization: {
        "@id": "https://buffaloprojects.com/organizations/test#organization",
      },
      identifier: { "@type": "PropertyValue", value: "cnc-1" },
      jobLocation: {
        address: {
          addressLocality: "Buffalo",
          addressRegion: "NY",
          addressCountry: expect.stringMatching(/^(US|USA)$/u),
        },
      },
      directApply: false,
    });
    expect(structured?.jobLocationType).toBeUndefined();
  });

  it("carries the street, postal code, and deadline the posting states", () => {
    const structured = jobPostingStructuredData(
      job({
        location: "10 Main St, Buffalo, NY 14202",
        deadline: "2026-10-31",
      }),
      PAGE_URL,
      "<p>Run the line.</p>",
      null,
    );
    expect(structured).toMatchObject({
      validThrough: "2026-10-31",
      jobLocation: {
        address: {
          streetAddress: "10 Main St",
          addressLocality: "Buffalo",
          postalCode: "14202",
        },
      },
    });
  });

  it("marks a remote role as telecommute without assuming who may apply", () => {
    const structured = jobPostingStructuredData(
      job({ location: "Remote", employmentType: "internship" }),
      PAGE_URL,
      "<p>Work from anywhere.</p>",
      null,
    );
    expect(structured).toMatchObject({
      employmentType: "INTERN",
      jobLocationType: "TELECOMMUTE",
    });
    expect(structured?.jobLocation).toBeUndefined();
    expect(structured?.applicantLocationRequirements).toBeUndefined();
  });

  it("limits remote applicants to a country only when the posting states one", () => {
    const remote = job({ location: "Remote" });
    const structured = jobPostingStructuredData(
      { ...remote, location: { ...remote.location, country: "US" } },
      PAGE_URL,
      "<p>Work from anywhere in the US.</p>",
      null,
    );
    expect(structured?.applicantLocationRequirements).toEqual({
      "@type": "Country",
      name: "USA",
    });
  });

  it("opens a US-remote role to US applicants without pinning it to listed cities", () => {
    const remote = job({
      location: "New York, New York, United States; Chicago, Illinois",
    });
    const structured = jobPostingStructuredData(
      {
        ...remote,
        workMode: "remote",
        location: { ...remote.location, city: "New York", region: "NY" },
      },
      PAGE_URL,
      "<p>Fully remote.</p>",
      null,
    );
    expect(structured).toMatchObject({
      jobLocationType: "TELECOMMUTE",
      applicantLocationRequirements: { "@type": "Country", name: "USA" },
    });
    expect(structured?.jobLocation).toBeUndefined();
  });

  it("keeps a named WNY office on a remote role", () => {
    const remote = job({ location: "Buffalo, NY" });
    const structured = jobPostingStructuredData(
      {
        ...remote,
        workMode: "remote",
        location: { ...remote.location, country: "US" },
      },
      PAGE_URL,
      "<p>Fully remote.</p>",
      null,
    );
    expect(structured?.jobLocation?.address).toMatchObject({
      addressLocality: "Buffalo",
    });
    expect(structured?.applicantLocationRequirements).toEqual({
      "@type": "Country",
      name: "USA",
    });
  });

  it("gives a state code and a real city, never a campus building", () => {
    const named = jobPostingStructuredData(
      job({ location: "Hamburg, New York" }),
      PAGE_URL,
      "<p>Run the line.</p>",
      null,
    );
    expect(named?.jobLocation?.address).toMatchObject({
      addressLocality: "Hamburg",
      addressRegion: "NY",
      addressCountry: "US",
    });
    const building = jobPostingStructuredData(
      job({ location: "Carlton House" }),
      PAGE_URL,
      "<p>Run the line.</p>",
      null,
    );
    expect(building?.jobLocation?.address.addressLocality).toBeUndefined();
    // Every published posting is in WNY, but the source named no state or
    // country, so none is sent.
    expect(building?.jobLocation?.address.addressRegion).toBeUndefined();
    expect(building?.jobLocation?.address.addressCountry).toBeUndefined();
  });

  it("sends description pay only with the posting's quote", () => {
    const base = job();
    const salary = (quote: string | null) =>
      jobPostingStructuredData(
        {
          ...base,
          facts: {
            ...base.facts,
            pay: {
              value: {
                min: 60_000,
                max: 80_000,
                period: "year",
                currency: "USD",
              },
              quote,
              origin: "description",
            },
          },
        },
        PAGE_URL,
        "<p>Run the line.</p>",
        null,
      )?.baseSalary;
    expect(salary("Salary: $60,000 - $80,000")).toBeDefined();
    expect(salary(null)).toBeUndefined();
  });

  it("sends a range, a lone bound, or an exact amount as the posting states it", () => {
    const salaryOf = (pay: { min: number | null; max: number | null }) => {
      const base = job();
      return jobPostingStructuredData(
        {
          ...base,
          facts: {
            ...base.facts,
            pay: {
              value: { ...pay, period: "year", currency: "USD" },
              quote: null,
              origin: "source-field",
            },
          },
        },
        PAGE_URL,
        "<p>Run the line.</p>",
        null,
      )?.baseSalary?.value;
    };
    expect(salaryOf({ min: 60_000, max: 80_000 })).toEqual({
      "@type": "QuantitativeValue",
      value: undefined,
      minValue: 60_000,
      maxValue: 80_000,
      unitText: "YEAR",
    });
    expect(salaryOf({ min: 60_000, max: null })).toEqual({
      "@type": "QuantitativeValue",
      value: undefined,
      minValue: 60_000,
      maxValue: undefined,
      unitText: "YEAR",
    });
    expect(salaryOf({ min: null, max: 80_000 })).toEqual({
      "@type": "QuantitativeValue",
      value: undefined,
      minValue: undefined,
      maxValue: 80_000,
      unitText: "YEAR",
    });
    expect(salaryOf({ min: 70_000, max: 70_000 })).toEqual({
      "@type": "QuantitativeValue",
      value: 70_000,
      minValue: undefined,
      maxValue: undefined,
      unitText: "YEAR",
    });
  });
});
