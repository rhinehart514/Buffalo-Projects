import { describe, expect, it } from "vitest";

import { descriptionMarkdown } from "./description";
import { publishedJob } from "./facts";
import { jobPostingStructuredData } from "./jobPostingStructuredData";
import { normalizeJobPosting } from "./normalize";
import type { PublishedJob } from "./schema";
import type { RawJobPosting } from "./types";

const PAGE_URL = "https://buffaloprojects.com/jobs/test-posting";
const HTML = "<p>Run the line.</p>";

function job(overrides: RawJobPosting = {}): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      sourceId: "test-source",
      externalId: "t-1",
      title: "Test Engineer",
      employer: "Test Employer",
      applicationUrl: "https://example.com/jobs/t-1",
      location: "Buffalo, NY",
      postedAt: "2026-09-20",
      freshness: "current",
      ...overrides,
    }),
    "2026-09-20T12:00:00.000Z",
    "checked-at-source",
    descriptionMarkdown,
  );
}

/** A site name with no town, as Roswell Park's board sends it. */
function siteOnly(geography: string | null): PublishedJob {
  const base = job({ location: "Power Plant" });
  return {
    ...base,
    location: {
      ...base.location,
      city: null,
      region: null,
      country: null,
      original: "Power Plant",
      display: "Power Plant",
    },
    source: { ...base.source, geography },
  };
}

describe("JobPosting datePosted", () => {
  it("falls back to the first-seen date when the source states none", () => {
    const undated = job({ postedAt: null });
    expect(jobPostingStructuredData(undated, PAGE_URL, HTML, null)).toBeNull();
    expect(
      jobPostingStructuredData(undated, PAGE_URL, HTML, null, {
        firstSeenAt: "2026-10-02T11:17:15.000Z",
      })?.datePosted,
    ).toBe("2026-10-02T11:17:15.000Z");
  });

  it("keeps the employer's own date when there is one", () => {
    expect(
      jobPostingStructuredData(job(), PAGE_URL, HTML, null, {
        firstSeenAt: "2026-10-02T11:17:15.000Z",
      })?.datePosted,
    ).toContain("2026-09-20");
  });
});

describe("JobPosting hiringOrganization", () => {
  it("adds the employer's own site and logo when known, and nothing else", () => {
    const structured = jobPostingStructuredData(job(), PAGE_URL, HTML, null, {
      sameAs: "https://www.example.com/careers",
      logo: "https://buffaloprojects.com/jobs/sources/logo.png",
    });
    expect(structured?.hiringOrganization).toEqual({
      "@type": "Organization",
      name: "Test Employer",
      sameAs: "https://www.example.com/careers",
      logo: "https://buffaloprojects.com/jobs/sources/logo.png",
    });
    expect(
      JSON.parse(
        JSON.stringify(
          jobPostingStructuredData(job(), PAGE_URL, HTML, null)
            ?.hiringOrganization,
        ),
      ),
    ).toEqual({ "@type": "Organization", name: "Test Employer" });
  });

  it("states validThrough only for a real deadline", () => {
    expect(
      jobPostingStructuredData(job(), PAGE_URL, HTML, null)?.validThrough,
    ).toBeUndefined();
    expect(
      jobPostingStructuredData(
        job({ deadline: "2026-11-30" }),
        PAGE_URL,
        HTML,
        null,
      )?.validThrough,
    ).toBe("2026-11-30");
  });
});

describe("JobPosting jobLocation", () => {
  it("sends no empty address for a site with no town or state", () => {
    const structured = jobPostingStructuredData(
      siteOnly(null),
      PAGE_URL,
      HTML,
      null,
    );
    expect(structured).not.toBeNull();
    expect(structured?.jobLocation).toBeUndefined();
  });

  it("takes New York from a source whose stated coverage is New York State", () => {
    expect(
      jobPostingStructuredData(
        siteOnly("Buffalo, Erie County, New York State / multi-region"),
        PAGE_URL,
        HTML,
        null,
      )?.jobLocation?.address,
    ).toEqual({
      "@type": "PostalAddress",
      addressRegion: "NY",
      addressCountry: "US",
    });
    // "Buffalo" alone names no state.
    expect(
      jobPostingStructuredData(siteOnly("Buffalo"), PAGE_URL, HTML, null)
        ?.jobLocation,
    ).toBeUndefined();
  });

  it("reads a city and street that the source ran together", () => {
    const base = job();
    // Highmark's board: "Buffalo NY, 1 Seneca St Ste 3400".
    const structured = jobPostingStructuredData(
      {
        ...base,
        location: {
          ...base.location,
          city: "Buffalo NY",
          region: "1 Seneca St Ste 3400",
          country: null,
          original: "Buffalo NY, 1 Seneca St Ste 3400",
          display: "Buffalo NY, 1 Seneca St Ste 3400",
        },
      },
      PAGE_URL,
      HTML,
      null,
    );
    expect(structured?.jobLocation?.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "1 Seneca St Ste 3400",
      addressLocality: "Buffalo",
      addressRegion: "NY",
      addressCountry: "US",
    });
  });
});

describe("JobPosting postalCode", () => {
  const address = (structured: ReturnType<typeof jobPostingStructuredData>) =>
    structured?.jobLocation?.address;

  it("keeps a ZIP the source states", () => {
    expect(
      address(
        jobPostingStructuredData(
          job({ location: "Buffalo, NY 14203" }),
          PAGE_URL,
          HTML,
          null,
        ),
      )?.["postalCode"],
    ).toBe("14203");
  });

  it("fills the one ZIP of a town USPS delivers under a single ZIP", () => {
    expect(
      address(
        jobPostingStructuredData(
          job({ location: "Alden, NY" }),
          PAGE_URL,
          HTML,
          null,
        ),
      ),
    ).toEqual({
      "@type": "PostalAddress",
      addressLocality: "Alden",
      addressRegion: "NY",
      postalCode: "14004",
      addressCountry: "US",
    });
  });

  it("leaves it out for a town that spans several ZIPs", () => {
    expect(
      address(jobPostingStructuredData(job(), PAGE_URL, HTML, null))?.[
        "postalCode"
      ],
    ).toBeUndefined();
  });

  it("takes the ZIP the posting's own text gives for its town", () => {
    const html =
      "<p>Location: 50 Fountain Plaza, Buffalo, New York 14202-2200</p>";
    expect(
      address(jobPostingStructuredData(job(), PAGE_URL, html, null))?.[
        "postalCode"
      ],
    ).toBe("14202");
  });

  it("leaves it out when the text gives two ZIPs for the town", () => {
    const html =
      "<p>Buffalo, NY 14202 or Buffalo, NY 14203. Apply by mail.</p>";
    expect(
      address(jobPostingStructuredData(job(), PAGE_URL, html, null))?.[
        "postalCode"
      ],
    ).toBeUndefined();
  });

  it("ignores a ZIP the text gives for another town", () => {
    const html = "<p>Headquartered in East Aurora, NY 14052.</p>";
    expect(
      address(jobPostingStructuredData(job(), PAGE_URL, html, null))?.[
        "postalCode"
      ],
    ).toBeUndefined();
  });

  it("fills nothing for a town outside New York", () => {
    expect(
      address(
        jobPostingStructuredData(
          job({ location: "Hamburg, PA" }),
          PAGE_URL,
          HTML,
          null,
        ),
      )?.["postalCode"],
    ).toBeUndefined();
  });
});

describe("JobPosting stated fields", () => {
  it("sends hours, benefits, credentials and a bonus only from quoted facts", () => {
    const stated = job({
      description:
        "<p><strong>Shift:</strong> Nights</p><p><strong>Weekly Hours:</strong> 40</p><p><strong>Requirements</strong></p><ul><li>Current New York State RN license required</li></ul><p><strong>What we offer</strong></p><ul><li>Medical, dental, and vision insurance</li></ul><p>This position is eligible for a $3,500 sign-on bonus.</p>",
    });
    const data = jobPostingStructuredData(stated, PAGE_URL, HTML, null);
    expect(data).toMatchObject({
      workHours: "Night shift, 40 hours per week",
      jobBenefits: "Health insurance, Dental, Vision",
      qualifications: "Required: RN license",
      incentiveCompensation: "Sign-on bonus of $3,500",
    });
    expect(data?.educationRequirements).toBeUndefined();
    const silent = jobPostingStructuredData(job(), PAGE_URL, HTML, null);
    expect(silent?.workHours).toBeUndefined();
    expect(silent?.jobBenefits).toBeUndefined();
  });
});
