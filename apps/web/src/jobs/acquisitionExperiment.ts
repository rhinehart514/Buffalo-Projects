/** Experiment accounting only. This module never grants source access or publishes. */
export interface AcquisitionObservation {
  strategy: string;
  employer: string;
  sourceUrl: string;
  applicationUrl: string;
  externalId: string;
  policyStatus: "reviewed-allowed" | "quarantine" | "restricted";
  policyEvidenceUrl?: string;
  observedAt: string;
}

function urlIdentity(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Expected an HTTP job URL");
  }
  url.hash = "";
  // Lever exposes the same posting under its detail and /apply URLs.
  if (/^jobs(?:\.eu)?\.lever\.co$/i.test(url.hostname)) {
    url.pathname = url.pathname.replace(/\/apply\/?$/, "");
  }
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|gclid|fbclid)$/i.test(key)) {
      url.searchParams.delete(key);
    }
  }
  url.searchParams.sort();
  return url.href;
}

export function summarizeAcquisition(
  observations: readonly AcquisitionObservation[],
  baselineApplicationUrls: readonly string[],
  baselineComplete: boolean,
) {
  const baseline = new Set(baselineApplicationUrls.map(urlIdentity));
  const jobs = new Map<string, AcquisitionObservation[]>();
  for (const row of observations) {
    const key = urlIdentity(row.applicationUrl);
    const group = jobs.get(key) ?? [];
    group.push(row);
    jobs.set(key, group);
  }
  const strategies = [...new Set(observations.map((row) => row.strategy))];
  return {
    baselineComplete,
    uniqueObservedJobs: jobs.size,
    strategies: strategies.map((strategy) => {
      const groups = [...jobs.entries()].filter(([, rows]) =>
        rows.some((row) => row.strategy === strategy),
      );
      const eligible = groups.filter(([, rows]) =>
        rows.some(
          (row) =>
            row.strategy === strategy &&
            row.policyStatus === "reviewed-allowed" &&
            row.policyEvidenceUrl,
        ),
      );
      return {
        strategy,
        observedJobs: groups.length,
        observedEmployers: new Set(
          groups.flatMap(([, rows]) =>
            rows
              .filter((row) => row.strategy === strategy)
              .map((row) => row.employer.trim().toLowerCase()),
          ),
        ).size,
        exclusiveObservedJobs: groups.filter(([, rows]) =>
          rows.every((row) => row.strategy === strategy),
        ).length,
        policyEligibleJobs: eligible.length,
        // An incomplete baseline can disprove novelty, but cannot prove it.
        verifiedNetNewJobs: baselineComplete
          ? eligible.filter(([key]) => !baseline.has(key)).length
          : null,
        maintenanceCostPer1000Jobs: null,
        sevenDayLiveFraction: null,
      };
    }),
  };
}

export function compareSourceObservation(
  first: { observedAt: string; ids: readonly string[] },
  later: {
    observedAt: string;
    ids: readonly string[];
    status: "complete" | "partial" | "failed";
  },
) {
  const before = Date.parse(first.observedAt);
  const after = Date.parse(later.observedAt);
  if (!Number.isFinite(before) || !Number.isFinite(after) || after < before) {
    throw new Error("Invalid observation chronology");
  }
  const ids = new Set(first.ids);
  const current = new Set(later.ids);
  const present = [...ids].filter((id) => current.has(id)).length;
  const complete = later.status === "complete";
  return {
    elapsedMs: after - before,
    present,
    missingFromCompleteInventory: complete ? ids.size - present : null,
    unobservedWithUnavailableInventory: complete ? 0 : ids.size - present,
    // Even a complete listing's absence is not independent proof of closure.
    provenClosed: null,
    sevenDayLiveFraction:
      complete && after - before >= 7 * 86_400_000 && ids.size
        ? present / ids.size
        : null,
  };
}
