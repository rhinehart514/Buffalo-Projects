import type { PublishedJob } from "./schema";

/**
 * Employers who asked us not to list their jobs. Matched on the canonical
 * employer so the request holds across every source that lists them.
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

export function isEmployerOptedOut(
  job: Pick<PublishedJob, "canonicalEmployer">,
): boolean {
  return OPTED_OUT.has(job.canonicalEmployer ?? "");
}
