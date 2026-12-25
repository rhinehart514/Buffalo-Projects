const HTML_ENTITY_REPLACEMENTS = new Map([
  ["&amp;", "&"],
  ["&nbsp;", " "],
  ["&quot;", '"'],
  ["&#39;", "'"],
  ["&apos;", "'"],
]);

function decodeSmallHtmlEntitySet(value: string): string {
  return value.replace(/&(?:amp|nbsp|quot|#39|apos);/gi, (entity) => {
    const replacement = HTML_ENTITY_REPLACEMENTS.get(entity.toLowerCase());
    return replacement ?? entity;
  });
}

/**
 * Canonicalize human text for comparison only. The returned value is not a
 * display title and must not replace the source title shown to a user.
 */
export function canonicalizeText(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim() || null;
  if (!trimmed) {
    return null;
  }

  const withoutMarkup = decodeSmallHtmlEntitySet(
    trimmed.replace(/<[^>]*>/g, " "),
  );
  const withoutDiacritics = withoutMarkup
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "");
  const canonical = withoutDiacritics
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

  return canonical.length > 0 ? canonical : null;
}
