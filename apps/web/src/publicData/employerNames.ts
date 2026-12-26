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

/** "MOOG, INC." is the organization "MOOG": trailing legal forms drop. */
export function filedOrganizationName(name: string): string {
  let current = name.trim();
  for (;;) {
    const next = current.replace(TRAILING_LEGAL_FORM, "").trim();
    if (next === current || next.length === 0) {
      return current;
    }
    current = next;
  }
}

const LEGAL_FORM_WORDS = new RegExp(`\\b(?:${LEGAL_FORMS})\\b`, "gu");

/**
 * The key a filed or registered employer name resolves to. A plan is often
 * filed under more than the name ("ALLIENT INC. (F/K/A …)"), so a legal form
 * drops wherever it stands, not only at the end.
 */
export function employerIdentityKey(name: string): string {
  return canonicalIdentityKey(filedOrganizationName(name))
    .replace(LEGAL_FORM_WORDS, " ")
    .replace(/\s+/gu, " ")
    .trim();
}
