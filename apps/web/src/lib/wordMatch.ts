function words(value: string): string[] {
  return value
    .toLocaleLowerCase("en-US")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/**
 * Every query word must start a word in the fields, so "ai" finds "AI Night"
 * but not "Trailblazers" or "retail".
 */
export function matchesWords(
  fields: readonly (string | null | undefined)[],
  query: string,
): boolean {
  const haystack = fields.flatMap((field) => (field ? words(field) : []));
  return words(query).every((word) =>
    haystack.some((candidate) => candidate.startsWith(word)),
  );
}
