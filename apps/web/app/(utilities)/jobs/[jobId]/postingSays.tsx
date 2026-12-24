import { Fragment, type ReactNode } from "react";

import styles from "./postingSays.module.css";

import { DeadlineTile } from "@/components/ui/DeadlineTile";
import { parseActiveDeadline } from "@/jobs/activeEvidence";
import { skillSentence } from "@/jobs/postingSkills";
import type { JobFacts, JobSkill } from "@/jobs/schema";
import { plainText } from "@/jobs/statedEmploymentType";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/**
 * A quote as a reader sees it: the posting's own words without the Markdown
 * around them (bold marks, list bullets, heading hashes), on one line.
 */
export function quoteWords(quote: string): string {
  return plainText(quote)
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*+•]|\d+[.)]|#+)\s+/u, "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/gu, " ")
    .trim();
}

/** The lines of a pay quote that carry an amount; all of it when none does. */
export function payQuote(quote: string | null | undefined): string | null {
  if (!quote) {
    return null;
  }
  const priced = quote.split("\n").filter((line) => /\$\s*\d/u.test(line));
  return priced.length ? priced.join("\n") : quote;
}

/** One fact on the page. A null value lets the posting's words stand alone. */
export interface StatedFact {
  readonly label: string;
  readonly value: string | null;
  readonly quotes?: readonly (string | null | undefined)[];
}

/**
 * The facts table: each fact once, over the posting's own words for it. A line
 * that states several things is quoted under the first; one that only repeats
 * the value is left out, and a fact with neither value nor words has no row.
 */
export function factRows(
  facts: readonly StatedFact[],
): (readonly [string, ReactNode])[] {
  const shown = new Set<string>();
  return facts.flatMap(({ label, value, quotes = [] }) => {
    const words = quotes
      .map((quote) => (quote ? quoteWords(quote) : ""))
      .filter((quote) => {
        const key = quote.toLowerCase();
        if (!quote || key === value?.toLowerCase() || shown.has(key)) {
          return false;
        }
        shown.add(key);
        return true;
      });
    if (value === null && words.length === 0) {
      return [];
    }
    return [
      [
        label,
        <Fragment key={label}>
          {value}
          {words.map((quote) => (
            <blockquote key={quote} className={styles["quote"]}>
              “{quote}”
            </blockquote>
          ))}
        </Fragment>,
      ] as const,
    ];
  });
}

/** The skills whose words the required-license row does not already quote. */
export function skillsBeyondLicenses(
  facts: Pick<JobFacts, "skills" | "licenses">,
): JobSkill[] {
  const licenses = facts.licenses
    .map((license) => quoteWords(license.quote ?? "").toLowerCase())
    .filter(Boolean);
  return facts.skills.filter((skill) => {
    const words = quoteWords(skillSentence(skill)).toLowerCase();
    return !licenses.some(
      (license) => license.includes(words) || words.includes(license),
    );
  });
}

/** A deadline's calendar day in Buffalo, or null for rolling or unread wording. */
export function deadlineDay(deadline: string | null): string | null {
  const parsed = parseActiveDeadline(deadline);
  if (!parsed) {
    return null;
  }
  return parsed.dateOnly
    ? `${parsed.year}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`
    : todayIso(new Date(parsed.timestamp));
}

/** Whole days from today in Buffalo to the deadline's day; null once it passed. */
export function daysUntil(
  day: string,
  today: string = todayIso(),
): number | null {
  const days = Math.round(
    (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      DAY_MS,
  );
  return Number.isFinite(days) && days >= 0 ? days : null;
}

/** "Dec 23": the apply-by day, short, as a figure and on the tile. */
export function shortDay(day: string): string {
  return formatBuffaloDate(day, {
    month: "short",
    day: "numeric",
    year: undefined,
  });
}

/** The countdown to the posting's own deadline, near the way to apply. */
export function ApplyByTile({
  deadline,
  closesAt,
  today = todayIso(),
}: {
  deadline: string | null;
  /** Where the posting closes, as a host name. */
  closesAt: string | null;
  today?: string;
}) {
  const day = deadlineDay(deadline);
  const days = day ? daysUntil(day, today) : null;
  if (!day || days === null) {
    return null;
  }
  return (
    <DeadlineTile
      days={days}
      title={`apply by ${shortDay(day)}`}
      detail={closesAt ? `Closes on ${closesAt}` : null}
    />
  );
}
