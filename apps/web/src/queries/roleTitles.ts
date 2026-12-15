import type { JobRoleSummary, PostedPaySummary } from "./jobRoles";

import { counted } from "@/lib/counted";
import { TITLE_LIMIT } from "@/lib/searchSnippet";

/**
 * Role page titles that carry posted pay: "LPN Jobs in Buffalo, NY:
 * $24–$31/hr, 18 openings". Searchers compare pay before they click, and a
 * single posting can't answer "how much do LPNs make here"; the role page can.
 *
 * The range is the median of each posting's low end to the median of each
 * posting's high end, in the pay period most postings use, and only once
 * enough postings list pay for a median (`MIN_PAY_SAMPLE`). Amounts are
 * rounded outward (low down, high up), so the title never narrows what
 * employers post. Titles without enough posted pay keep the caller's
 * fallback.
 */

/** The typical posted range, compact: "$24–$31/hr", "$62k–$85k/yr". Null without a median. */
export function compactPostedPay(
  pay: readonly PostedPaySummary[],
): string | null {
  const sample = [...pay]
    .filter(
      (summary) => summary.medianLow !== null && summary.medianHigh !== null,
    )
    .sort((left, right) => right.postings - left.postings)[0];
  if (!sample || sample.medianLow === null || sample.medianHigh === null) {
    return null;
  }
  const low = Math.min(sample.medianLow, sample.medianHigh);
  const high = Math.max(sample.medianLow, sample.medianHigh);
  if (low <= 0) {
    return null;
  }
  if (sample.period === "hour") {
    const from = Math.floor(low);
    const to = Math.ceil(high);
    return from === to ? `$${from}/hr` : `$${from}–$${to}/hr`;
  }
  const from = Math.floor(low / 1000);
  const to = Math.ceil(high / 1000);
  return from === to ? `$${from}k/yr` : `$${from}k–$${to}k/yr`;
}

/**
 * The role title with pay when it fits in a search result, else `fallback`
 * (today's `roleTitle(role)`). `searchName` is the short form people type,
 * such as "LPN", or null.
 */
export function roleTitleWithPay(
  role: Pick<JobRoleSummary, "name" | "openings" | "pay">,
  searchName: string | null,
  fallback: string,
): string {
  const pay = compactPostedPay(role.pay);
  if (!pay) {
    return fallback;
  }
  const count = `${counted(role.openings, "opening")}`;
  const lead = searchName ?? role.name;
  const candidates = [
    ...(searchName
      ? [`${searchName} (${role.name}) Jobs in Buffalo, NY: ${pay}, ${count}`]
      : []),
    `${lead} Jobs in Buffalo, NY: ${pay}, ${count}`,
    `${lead} Jobs in Buffalo: ${pay}, ${count}`,
    `${lead} Jobs in Buffalo, NY: ${pay}`,
    `${lead} Jobs in Buffalo: ${pay}`,
  ];
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ?? fallback
  );
}
