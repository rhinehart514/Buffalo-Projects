import { JSDOM } from "jsdom";

import { arrayValue, recordValue, stringField } from "../collectors/http";
import { isPlausiblePay } from "../payPlausibility";
import type { CompensationPeriod } from "../schema";

import type { ObservedPosting } from "./sourceRead";

import { parseJsonScriptPayloads } from "@/lib/http/jsonScriptPayloads";

/**
 * Checks the live Buffalo Projects job page, not the snapshot behind it. The
 * data can be right and the page wrong: a date-only posted date rendered in
 * another time zone shows the day before, and JSON-LD can send Google a
 * salary the page never shows. Read-only; reported beside the audit and not
 * counted in its error rate.
 */

export interface RenderedMismatch {
  field: "posted-date" | "employment-type" | "structured-salary";
  rendered: string;
  expected: string;
}

/** The page's labeled facts: `<dt>Pay</dt><dd>…</dd>`. */
function renderedFacts(html: string): Map<string, string> {
  const { document } = new JSDOM(html).window;
  const facts = new Map<string, string>();
  for (const term of document.querySelectorAll("dt")) {
    const value = term.nextElementSibling;
    const label = term.textContent?.trim();
    if (label && value?.tagName === "DD" && !facts.has(label)) {
      facts.set(label, (value.textContent ?? "").replace(/\s+/gu, " ").trim());
    }
  }
  return facts;
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** "October 4, 2026" as "2026-10-04"; null for anything else. */
function longDateIso(value: string): string | null {
  const match = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/u.exec(value.trim());
  const month = match ? MONTHS.indexOf(match[1]!.toLowerCase()) : -1;
  return match && month >= 0
    ? `${match[3]}-${String(month + 1).padStart(2, "0")}-${match[2]!.padStart(2, "0")}`
    : null;
}

/** "Full Time" as "full_time"; "Not listed" as null. */
function renderedType(value: string | undefined): string | null {
  return !value || value === "Not listed"
    ? null
    : value.toLowerCase().replace(/[\s-]+/gu, "_");
}

function salaryPeriod(unit: string | null): CompensationPeriod {
  switch (unit) {
    case "HOUR":
      return "hour";
    case "DAY":
      return "day";
    case "WEEK":
      return "week";
    case "MONTH":
      return "month";
    case "YEAR":
      return "year";
    default:
      return "unknown";
  }
}

function amount(
  value: ReturnType<typeof recordValue>,
  ...keys: string[]
): number | null {
  for (const key of keys) {
    const found = value?.[key];
    // Number.isFinite is false for anything that is not a finite number.
    if (Number.isFinite(found)) {
      return Number(found);
    }
  }
  return null;
}

/** JobPosting JSON-LD salaries no rate could be. */
function implausibleStructuredSalary(html: string): string | null {
  for (const payload of parseJsonScriptPayloads(html)) {
    for (const node of [payload, ...arrayValue(payload)]) {
      const posting = recordValue(node);
      const value =
        posting?.["@type"] === "JobPosting"
          ? recordValue(recordValue(posting["baseSalary"])?.["value"])
          : null;
      if (!value) {
        continue;
      }
      const min = amount(value, "value", "minValue");
      const max = amount(value, "value", "maxValue");
      const unit = stringField(value, "unitText");
      if (!isPlausiblePay(min, max, salaryPeriod(unit))) {
        return `${min ?? "?"}–${max ?? "?"} ${unit ?? "no unit"}`;
      }
    }
  }
  return null;
}

/** Where the live page disagrees with the source, field by field. */
export function renderedPageMismatches(
  html: string,
  source: Pick<ObservedPosting, "postedOn" | "employmentType">,
): RenderedMismatch[] {
  const facts = renderedFacts(html);
  const mismatches: RenderedMismatch[] = [];
  const posted = facts.get("Posted by employer");
  if (source.postedOn && posted && longDateIso(posted) !== source.postedOn) {
    mismatches.push({
      field: "posted-date",
      rendered: posted,
      expected: source.postedOn,
    });
  }
  const type = facts.get("Employment type");
  if (
    source.employmentType &&
    type !== undefined &&
    renderedType(type) !== source.employmentType
  ) {
    mismatches.push({
      field: "employment-type",
      rendered: type,
      expected: source.employmentType,
    });
  }
  const salary = implausibleStructuredSalary(html);
  if (salary) {
    mismatches.push({
      field: "structured-salary",
      rendered: salary,
      expected: "no baseSalary, or a plausible one",
    });
  }
  return mismatches;
}
