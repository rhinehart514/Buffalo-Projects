import type { ReactNode } from "react";

import { DetailSection } from "@/components/patterns/Detail";
import styles from "@/components/public/PublicDetail.module.css";
import { DeadlineTile } from "@/components/ui/DeadlineTile";
import { parseActiveDeadline } from "@/jobs/activeEvidence";
import { BENEFIT_LABELS, LICENSE_LABELS } from "@/jobs/postingStatements";
import type { JobFacts } from "@/jobs/schema";
import { plainText } from "@/jobs/statedEmploymentType";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

const DAY_MS = 86_400_000;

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

/** One line the posting wrote, and what it states, in plain words. */
export interface PostingQuote {
  readonly labels: readonly string[];
  readonly quote: string;
}

/**
 * The posting's own words behind the facts on the page: pay, work mode,
 * licenses and benefits, each only when its quote exists. Pay is quoted only
 * when the page shows the employer's pay (`payShown`), so a bonus or an
 * estimate is never offered as what the job pays. One line that states
 * several things (dental, vision) is quoted once with every label.
 */
export function postingQuotes(
  facts: Pick<JobFacts, "pay" | "workMode" | "licenses" | "benefits">,
  payShown: boolean,
): PostingQuote[] {
  const byQuote = new Map<string, string[]>();
  const add = (label: string, quote: string | null | undefined) => {
    const words = quote ? quoteWords(quote) : "";
    if (!words) {
      return;
    }
    const labels = byQuote.get(words) ?? [];
    if (!labels.includes(label)) {
      labels.push(label);
    }
    byQuote.set(words, labels);
  };
  if (payShown) {
    add("Pay", facts.pay?.quote);
  }
  add("Work mode", facts.workMode?.quote);
  for (const license of facts.licenses) {
    add(LICENSE_LABELS[license.value], license.quote);
  }
  for (const benefit of facts.benefits) {
    add(BENEFIT_LABELS[benefit.value], benefit.quote);
  }
  return [...byQuote].map(([quote, labels]) => ({ labels, quote }));
}

/**
 * "What the posting says": each quote verbatim under what it states, then
 * the rest of the posting's own words (its skills, its full text).
 */
export function PostingSays({
  quotes,
  children = null,
}: {
  quotes: readonly PostingQuote[];
  /** More of the posting itself; null when there is none. */
  children?: ReactNode;
}) {
  if (quotes.length === 0 && !children) {
    return null;
  }
  return (
    <DetailSection id="posting-says" title="What the posting says">
      {quotes.length > 0 ? (
        <div className={styles["skillGroup"]}>
          <ul>
            {quotes.map(({ quote, labels }) => (
              <li key={quote}>
                <strong>{labels.join(", ")}</strong>
                <blockquote>“{quote}”</blockquote>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {children}
    </DetailSection>
  );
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
