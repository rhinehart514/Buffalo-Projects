import { z } from "zod";

/** Every failure cause triage can name. Jev chooses among exactly these. */
export const FAILURE_CAUSES = [
  "robots-txt",
  "missing-credentials",
  "host-policy",
  "pagination-mismatch",
  "validation",
  "rate-limited",
  "auth-or-bot-wall",
  "site-changed",
  "timeout-or-network",
  "source-empty",
  "other",
] as const;

export const FailureCauseSchema = z.enum(FAILURE_CAUSES);

export type FailureCause = z.infer<typeof FailureCauseSchema>;

export interface RunbookStep {
  summary: string;
  step: string;
  /**
   * Report text that evidences this cause. Evidence quotes are always these
   * matches, copied from the report by code, never written by a model.
   */
  evidence: readonly RegExp[];
}

/**
 * One runbook step per cause. The rules try causes in this record's key
 * order, so more specific shapes (a named host policy) win over generic ones
 * (a timeout) when a report shows both.
 */
export const RUNBOOK: Record<FailureCause, RunbookStep> = {
  "robots-txt": {
    summary:
      "The source's robots.txt disallows a URL the collector needs, or could not be read, so nothing was fetched.",
    step: "Disallowed: do not change the adapter or user agent to get around it. Add the source to src/jobs/pausedSources.ts and its collector record to excludedFromP0, or find an endpoint robots.txt allows or ask the owner for permission or a feed. Unreadable (5xx or no answer): wait for the next run; previous records are kept meanwhile.",
    evidence: [
      /robots\.txt on \S+ disallows [^;—]+/,
      /robots\.txt on \S+ could not be read[^;—]*/,
    ],
  },
  "missing-credentials": {
    summary: "A step needs a key or credential that was not configured.",
    step: "Set the named secret for the refresh workflow; previous records are kept meanwhile.",
    evidence: [/\b[A-Z][A-Z0-9_]*_(?:API_)?KEY is not set/, /no credentials/i],
  },
  "host-policy": {
    summary:
      "A listing links to a host outside the source's approved hosts, so it was dropped on purpose.",
    step: "Confirm the scan counts that rejection as policyRejected rather than missing. Allowlist the host only if it is the employer's own hiring system.",
    evidence: [/outside the approved host policy: \S+/],
  },
  "pagination-mismatch": {
    summary:
      "The listing read ended before, or disagreed with, the total the source itself reported.",
    step: "Check pagination: a total that changes between pages (Workday reports total 0 after page 1), a page parameter the API ignores (Greenhouse), or a page/job bound that is too low.",
    evidence: [
      /stopped at \d+ of (?:\d+|unknown) jobs[^;—]*/,
      /incomplete board scan: [^—;]+/,
      /repeated a cursor[^;—]*/,
      /safety bound[^;—]*/,
    ],
  },
  validation: {
    summary: "The read failed a publication check, so its records were held.",
    step: "Review the observed count against the source; if the change is real, rerun the workflow with accept_growth. Schema errors need a code fix.",
    evidence: [
      /source count increased beyond the publication gate/,
      /schema: [^;]+/,
      /fell by more than \d+%/,
    ],
  },
  "rate-limited": {
    summary: "The source throttled the collector with HTTP 429.",
    step: "Do not raise concurrency. Check the host throttle in src/jobs/collectors/http.ts: several sources on one Workday data center (wd5) share one limit. The next run retries after Retry-After.",
    evidence: [/request failed with HTTP 429/, /too many requests/i],
  },
  "auth-or-bot-wall": {
    summary:
      "The source refused the collector as unauthenticated or automated.",
    step: "Open the URL in a browser. If it needs a login or a challenge page, the source needs a different reader or a manual export; do not work around the wall. A Cloudflare bot challenge (cf-mitigated: challenge) closes that host for the run; other Workday tenants are still read. The challenged source keeps its previous postings for five days.",
    evidence: [
      /request failed with HTTP 40[13]/,
      /\S+ answered with a Cloudflare bot challenge[^;]*/,
      /captcha|cloudflare(?! bot challenge)|access denied/i,
      /did not establish a collector session/,
    ],
  },
  "site-changed": {
    summary: "The source's URL, markup, or API shape changed under the reader.",
    step: "Open the source URL and compare the response with the adapter's expectations; update the config or adapter, not the thresholds.",
    evidence: [
      /request failed with HTTP 4(?:04|10)/,
      /not valid JSON[^;—]*/,
      /did not (?:expose|contain) [^;—]+/,
      /invalid (?:response|serverInitialData)[^;—]*/,
    ],
  },
  "timeout-or-network": {
    summary: "The source was slow, unreachable, or returned a server error.",
    step: "Wait for the next scheduled run before changing code. If it repeats, check whether the collector loops over pages the source ignores.",
    evidence: [
      /timed out after \d+ms/,
      /request failed with HTTP 5\d\d/,
      /Collector request failed: [^;—]+/,
    ],
  },
  "source-empty": {
    summary: "The source returned nothing, or was withdrawn.",
    step: "Confirm on the source site whether the board or feed still exists; retire the source if it was withdrawn.",
    evidence: [/returned (?:no|0) \w+/i, /no (?:jobs|events|listings) found/i],
  },
  other: {
    summary: "The report does not match a known failure shape.",
    step: "Read the full refresh report for this source and add the new shape to the runbook.",
    evidence: [/collector returned partial/],
  },
};

/** Distinct report text that evidences `cause`, in report order, at most 3. */
export function evidenceFor(
  cause: FailureCause,
  failureText: readonly string[],
): string[] {
  const quotes: string[] = [];
  const patterns = RUNBOOK[cause].evidence.map(
    (pattern) => new RegExp(pattern.source, `${pattern.flags}g`),
  );
  for (const line of failureText) {
    for (const global of patterns) {
      for (const match of line.matchAll(global)) {
        const quote = match[0].trim();
        if (!quotes.includes(quote)) {
          quotes.push(quote);
        }
      }
    }
  }
  return quotes.slice(0, 3);
}

/** The first cause, in runbook order, with evidence in the report. */
export function ruleCause(
  failureText: readonly string[],
): { cause: FailureCause; evidence: string[] } | null {
  for (const cause of FAILURE_CAUSES) {
    const evidence = evidenceFor(cause, failureText);
    if (evidence.length > 0) {
      return { cause, evidence };
    }
  }
  return null;
}
