export function jobImageOrganizationKey(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(
      /\b(?:corporation|corp|incorporated|inc|company|co|llc|ltd)\b$/i,
      "",
    )
    .trim();
}
