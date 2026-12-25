import { describe, expect, it } from "vitest";

import {
  readPostingPage,
  readPostingText,
} from "@/organizations/pastedPosting";

const DINER = `Line Cook at Dusty's Diner

We're a small breakfast spot on Elmwood looking for someone steady.
Pay: $19-$22/hour plus tips
612 Elmwood Ave, Buffalo, NY 14222
To apply, email jobs@dustysdiner.example or stop in.`;

describe("readPostingText", () => {
  it("reads what a posting states, each with the line it came from", () => {
    const read = readPostingText(DINER);
    expect(read.title?.value).toBe("Line Cook");
    expect(read.employer?.value).toBe("Dusty's Diner");
    expect(read.pay).toEqual({
      value: "$19–$22 an hour",
      quote: "Pay: $19-$22/hour plus tips",
    });
    expect(read.location?.value).toBe("Buffalo, NY");
    expect(read.apply?.value).toBe("jobs@dustysdiner.example");
    expect(read.description).toContain("small breakfast spot");
  });

  it("skips a heading and reads the job after it", () => {
    expect(
      readPostingText("Now hiring!\nWe're hiring a delivery driver.").title
        ?.value,
    ).toBe("delivery driver");
    expect(readPostingText("Job title: Dental Hygienist").title?.value).toBe(
      "Dental Hygienist",
    );
  });

  it("leaves a field empty when the posting is unclear", () => {
    const read = readPostingText(
      `We are a family shop with forty years on Hertel Avenue. Come see us.
Servers make $15 an hour. Cooks make $20 an hour.
Offices in Buffalo, NY and Rochester. Also Amherst, NY.
Questions? 716-555-0100 is our fax. $500 sign-on bonus.`,
    );
    expect(read.title).toBeNull();
    expect(read.pay).toBeNull();
    expect(read.location).toBeNull();
    expect(read.apply).toBeNull();
  });

  it("never reads commission, a bonus or a bare figure as pay", () => {
    expect(
      readPostingText("Sales rep\nEarn $90,000 a year in commission").pay,
    ).toBeNull();
    expect(
      readPostingText("Driver\n$1,000 bonus after 90 days").pay,
    ).toBeNull();
    expect(readPostingText("Driver\nPay is $24").pay).toBeNull();
    expect(
      readPostingText("Clerk\nWhere the minimum wage is $16/hour, it applies.")
        .pay,
    ).toBeNull();
  });

  it("keeps the words that limit a figure", () => {
    expect(readPostingText("Welder\nUp to $32 per hour").pay?.value).toBe(
      "Up to $32 an hour",
    );
    expect(readPostingText("Welder\nStarting at $24/hr").pay?.value).toBe(
      "From $24 an hour",
    );
  });

  it("takes the unit from the line that states the figure", () => {
    expect(
      readPostingText("Clerk\nStarting hourly rate: $17.25 - $18").pay?.value,
    ).toBe("$17.25–$18 an hour");
  });

  it("takes a phone number only when the line says to call it", () => {
    expect(
      readPostingText("Barber\nCall (716) 555-0142 to apply").apply?.value,
    ).toBe("(716) 555-0142");
  });
});

const page = (jobs: object[], body = "") =>
  `<html><head>${jobs
    .map(
      (job) =>
        `<script type="application/ld+json">${JSON.stringify(job)}</script>`,
    )
    .join("")}</head><body>${body}</body></html>`;

const JOB = {
  "@context": "https://schema.org",
  "@type": "JobPosting",
  title: "Machinist",
  description: "<p>Run the lathe.</p><p>Days, 7 to 3.</p>",
  hiringOrganization: { "@type": "Organization", name: "Falls Machine" },
  jobLocation: {
    "@type": "Place",
    address: { addressLocality: "Tonawanda", addressRegion: "NY" },
  },
  baseSalary: {
    "@type": "MonetaryAmount",
    currency: "USD",
    value: {
      "@type": "QuantitativeValue",
      minValue: 26,
      maxValue: 34,
      unitText: "HOUR",
    },
  },
};

describe("readPostingPage", () => {
  const url = "https://fallsmachine.example/jobs/machinist";

  it("reads the page's own job data, and applies at the page", () => {
    const result = readPostingPage(page([JOB]), url);
    expect(result).toMatchObject({
      status: "read",
      posting: {
        title: { value: "Machinist" },
        employer: { value: "Falls Machine" },
        pay: { value: "$26–$34 an hour" },
        location: { value: "Tonawanda, NY" },
        apply: { value: url },
        description: "Run the lathe.\n\nDays, 7 to 3.",
      },
    });
  });

  it("asks for one job when the page lists several", () => {
    expect(
      readPostingPage(page([JOB, { ...JOB, title: "Welder" }]), url),
    ).toEqual({ status: "unread", why: "several" });
  });

  it("doesn't read a whole board as a job when a closed posting lands there", () => {
    const body = `<h1>Current openings at Fixture Employer</h1><p>${"Account Executive, Remote. ".repeat(9)}</p>`;
    expect(readPostingPage(page([], body), url)).toEqual({
      status: "unread",
      why: "several",
    });
  });

  it("reads a plain page by its one heading", () => {
    const result = readPostingPage(
      page(
        [],
        `<nav>Home</nav><main><h1>Front Desk Clerk</h1><p>Greet guests and answer the phone at our hotel on the lake. Evenings and weekends.</p><p>$18.50 per hour</p></main>`,
      ),
      url,
    );
    expect(result).toMatchObject({
      status: "read",
      posting: {
        title: { value: "Front Desk Clerk" },
        employer: null,
        pay: { value: "$18.50 an hour" },
      },
    });
  });

  it("doesn't take a careers page's own heading for the job", () => {
    expect(
      readPostingPage(
        page(
          [],
          `<h1>Job Opportunities</h1><p>${"Laborer, full time. ".repeat(9)}</p>`,
        ),
        url,
      ),
    ).toEqual({ status: "unread", why: "empty" });
  });

  it("says so when the page holds nothing to read", () => {
    expect(readPostingPage(page([], "<div id=root></div>"), url)).toEqual({
      status: "unread",
      why: "empty",
    });
  });
});
