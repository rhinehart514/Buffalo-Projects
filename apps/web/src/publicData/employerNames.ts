import { canonicalIdentityKey } from "./identity";

/** Legal forms a business name may carry, as they appear in a pattern. */
export const LEGAL_FORMS =
  "incorporated|inc|corporation|corp|company|co|limited|ltd|llc|l\\.l\\.c|lp|llp|pllc|pc|p\\.c";

const TRAILING_LEGAL_FORM = new RegExp(
  `[,.]?\\s+(?:${LEGAL_FORMS})\\.?$`,
  "iu",
);

/**
 * Two spellings of one employer's name compare equal here only when they are
 * the same words: case, spacing, punctuation, "&" for "and", a legal suffix, and "WNY"
 * for "Western New York" are the only differences allowed. Nothing fuzzy, so
 * two organizations that merely sound alike never merge.
 */
export function employerNameKey(name: string): string {
  return canonicalIdentityKey(
    name
      .replace(/\bWNY\b/giu, "western new york")
      .trim()
      .replace(TRAILING_LEGAL_FORM, ""),
  ).replaceAll(" ", "");
}
