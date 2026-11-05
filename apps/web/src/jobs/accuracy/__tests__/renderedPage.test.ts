import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { renderedPageMismatches } from "../renderedPage";

const facts = (rows: Record<string, string>) =>
  `<dl>${Object.entries(rows)
    .map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`)
    .join("")}</dl>`;

/** A salary value as a page might publish it, well-formed or not. */
interface SalaryValue {
  value?: number;
  minValue?: number | string;
  maxValue?: number;
  unitText?: string;
}

/** The JSON-LD nodes these cases publish. */
interface LdNode {
  "@type": string;
  name?: string;
  baseSalary?: { "@type"?: string; value: SalaryValue | { value: number } };
}

const jsonLd = (payload: LdNode | LdNode[]) =>
  `<script type="application/ld+json">${JSON.stringify(payload)}</script>`;

const posting = (value: SalaryValue) => ({
  "@type": "JobPosting",
  baseSalary: { "@type": "MonetaryAmount", value },
});

const none = { postedOn: null, employmentType: null };

describe("renderedPageMismatches", () => {
  it("compares only facts both sides state", () => {
    const html = `<html><body>${facts({
      "Posted by employer": "Last week",
      "Employment type": "Part-time",
    })}</body></html>`;
    // A date the page writes another way is a mismatch; a matching type is not.
    expect(
      renderedPageMismatches(html, {
        postedOn: "2026-10-05",
        employmentType: "part_time",
      }),
    ).toEqual([
      { field: "posted-date", rendered: "Last week", expected: "2026-10-05" },
    ]);
    expect(
      renderedPageMismatches("<p>No facts</p>", {
        postedOn: "2026-10-05",
        employmentType: "full_time",
      }),
    ).toEqual([]);
  });

  it("reads the first label only and ignores a term without a value", () => {
    const html = `<dl><dt>Employment type</dt><dd>Full Time</dd><dt>Employment type</dt><dd>Contract</dd><dt>Orphan</dt></dl>`;
    expect(
      renderedPageMismatches(html, {
        postedOn: null,
        employmentType: "full_time",
      }),
    ).toEqual([]);
  });

  it.each([
    ["HOUR", 20, 30, false],
    ["HOUR", 2, 3, true],
    ["DAY", 150, 200, false],
    ["WEEK", 900, 1_100, false],
    ["MONTH", 4_000, 5_000, false],
    ["YEAR", 62, 353.2, true],
    ["YEAR", 60_000, 80_000, false],
  ] as const)(
    "judges a %s salary of %d–%d (implausible: %s)",
    (unitText, minValue, maxValue, implausible) => {
      const html = jsonLd(posting({ minValue, maxValue, unitText }));
      expect(renderedPageMismatches(html, none)).toHaveLength(
        implausible ? 1 : 0,
      );
    },
  );

  it("reads an exact value, a graph array, and a salary with no unit", () => {
    expect(
      renderedPageMismatches(
        jsonLd([
          { "@type": "Organization", name: "Employer" },
          posting({ value: 0, unitText: "HOUR" }),
        ]),
        none,
      ),
    ).toEqual([
      {
        field: "structured-salary",
        rendered: "0–0 HOUR",
        expected: "no baseSalary, or a plausible one",
      },
    ]);
    expect(
      renderedPageMismatches(jsonLd(posting({ minValue: "lots" })), none),
    ).toEqual([
      {
        field: "structured-salary",
        rendered: "?–? no unit",
        expected: "no baseSalary, or a plausible one",
      },
    ]);
  });

  it("ignores JSON-LD that is not a JobPosting salary", () => {
    expect(
      renderedPageMismatches(
        jsonLd({ "@type": "Event", baseSalary: { value: { value: 0 } } }) +
          jsonLd({ "@type": "JobPosting" }),
        none,
      ),
    ).toEqual([]);
  });
});
