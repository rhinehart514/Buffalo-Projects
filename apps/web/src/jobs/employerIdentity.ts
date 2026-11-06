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

export function canonicalEmployer(
  value: string | null | undefined,
): string | null {
  return canonicalizeText(value);
}
/** "Calspan LLC" and "Calspan" are the same employer: legal suffixes drop. */
export function employerDisplayKey(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(
      /[,.]?\s+(?:inc|llc|l\.l\.c|corp|corporation|co|company|ltd|lp|llp|pllc|pc)\.?$/u,
      "",
    )
    .replace(/[^a-z0-9]+/g, "");
}

function collectorOrganizationKey(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const key = value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "")
    .trim();
  return key.length > 0 ? key : null;
}

export function organizationMatches(
  actual: string | null,
  expected: string | null,
  aliases: readonly (string | null)[] = [],
): boolean {
  const actualKey = collectorOrganizationKey(actual);
  if (!actualKey) {
    return false;
  }

  return [expected, ...aliases].some(
    (candidate) => collectorOrganizationKey(candidate) === actualKey,
  );
}

export const seedTextIdentity = (value: string | null | undefined): string =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

export const seedEmployerIdentity = (
  value: string | null | undefined,
): string =>
  seedTextIdentity(value)
    .replace(
      /\b(incorporated|corporation|company|limited|llc|inc|corp|ltd|lp|llp)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
