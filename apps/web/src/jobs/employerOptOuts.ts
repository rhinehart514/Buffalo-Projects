import { canonicalEmployer } from "./employerIdentity";

/**
 * Employers who asked us not to list their jobs. Matched on the canonical
 * employer so the request holds across every source that lists them, and
 * across every output: the board, the history, the organization catalog,
 * alerts, and frozen reports.
 */
export const EMPLOYER_OPT_OUTS: ReadonlyArray<{
  canonicalEmployer: string;
  requestedOn: string;
  via: string;
}> = [
  {
    canonicalEmployer: "floe",
    requestedOn: "2026-10-14",
    via: "Floe's founder, through 43North",
  },
];

const OPTED_OUT = new Set(
  EMPLOYER_OPT_OUTS.map((optOut) => optOut.canonicalEmployer),
);

/**
 * True when either the canonical employer or the display name canonicalizes
 * to an opted-out employer. Older artifacts carry only a display name.
 */
export function isEmployerOptedOut(job: {
  canonicalEmployer?: string | null;
  employer?: string | null;
}): boolean {
  if (job.canonicalEmployer && OPTED_OUT.has(job.canonicalEmployer)) {
    return true;
  }
  return isEmployerNameOptedOut(job.employer);
}

export function isEmployerNameOptedOut(
  name: string | null | undefined,
): boolean {
  const canonical = canonicalEmployer(name);
  return canonical !== null && OPTED_OUT.has(canonical);
}
