// Google shows about 60 characters of a title and 160 of a description, then
// cuts mid-word. These keep generated titles and descriptions inside that.

const SITE_SUFFIX = " | Buffalo Projects";
export const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

/** Adds the site name when it fits; the page's own words matter more. */
export function pageTitle(core: string, limit = TITLE_LIMIT): string {
  const trimmed = core.trim();
  return trimmed.length + SITE_SUFFIX.length <= limit
    ? `${trimmed}${SITE_SUFFIX}`
    : trimmed;
}

/** Ends on a whole sentence when one fits, otherwise on a whole word. */
export function metaDescription(
  text: string,
  limit = DESCRIPTION_LIMIT,
): string {
  const clean = text.replace(/\s+/gu, " ").trim();
  if (clean.length <= limit) {
    return clean;
  }
  const head = clean.slice(0, limit);
  const sentenceEnd = Math.max(
    head.lastIndexOf(". "),
    head.lastIndexOf("! "),
    head.lastIndexOf("? "),
  );
  if (sentenceEnd >= limit / 2) {
    return head.slice(0, sentenceEnd + 1);
  }
  const wordEnd = clean.slice(0, limit - 1).lastIndexOf(" ");
  const cut = wordEnd > 0 ? clean.slice(0, wordEnd) : clean.slice(0, limit - 1);
  return `${cut.replace(/[\s,;:–—-]+$/u, "")}…`;
}
