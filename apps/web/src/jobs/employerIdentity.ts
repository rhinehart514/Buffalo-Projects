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

/**
 * Two spellings of one employer's name compare equal here only when they are
 * the same words: case, punctuation, "&" for "and", a legal suffix, and "WNY"
 * for "Western New York" are the only differences allowed. Nothing fuzzy, so
 * two organizations that merely sound alike never merge.
 */
export function employerSpellingKey(value: string): string {
  return employerDisplayKey(
    value
      .normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/&/gu, " and ")
      .replace(/\bWNY\b/giu, "western new york")
      .trim(),
  );
}

/**
 * One name per employer: where sources spell the same employer two ways
 * ("Aspire of WNY", "Aspire of Western New York"), every job takes the
 * spelling most of its openings use, ties to the shorter then the first in
 * order. Only `employer` changes; the source's own name stays as published.
 */
export function mergeEmployerSpellings<T extends { employer: string | null }>(
  jobs: readonly T[],
): T[] {
  const spellings = new Map<string, Map<string, number>>();
  for (const { employer } of jobs) {
    if (!employer) {
      continue;
    }
    const key = employerSpellingKey(employer);
    const counts = spellings.get(key) ?? new Map<string, number>();
    counts.set(employer, (counts.get(employer) ?? 0) + 1);
    spellings.set(key, counts);
  }
  const chosen = new Map<string, string>();
  for (const [key, counts] of spellings) {
    if (counts.size < 2) {
      continue;
    }
    const [name] = [...counts.entries()].sort(
      ([a, countA], [b, countB]) =>
        countB - countA || a.length - b.length || a.localeCompare(b),
    )[0]!;
    chosen.set(key, name);
  }
  if (chosen.size === 0) {
    return [...jobs];
  }
  return jobs.map((job) => {
    const name = job.employer
      ? chosen.get(employerSpellingKey(job.employer))
      : undefined;
    return name && name !== job.employer ? { ...job, employer: name } : job;
  });
}
