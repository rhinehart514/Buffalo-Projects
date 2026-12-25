/** Source ids of openings an Organization's own team posted on Buffalo Projects. */
export const ORGANIZATION_SOURCE_PREFIX = "organization:";

function idPart(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed
    ? trimmed
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
    : null;
}

/**
 * Create an ID that is stable across collection runs and independent of a
 * posting's title, pay, or current URL.
 */
export function stableJobId(
  sourceId: string | null | undefined,
  externalId: string | null | undefined,
): string | null {
  const sourcePart = idPart(sourceId);
  const externalPart = idPart(externalId);

  return sourcePart && externalPart ? `${sourcePart}:${externalPart}` : null;
}

/** Matches the public read identity, so page links and ledger keys agree. */
export const jobKey = (job: {
  readonly id: string | null;
  readonly sourceId: string;
  readonly title: string | null;
}) => job.id ?? `${job.sourceId}:${job.title}`;
