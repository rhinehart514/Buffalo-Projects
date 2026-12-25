/** Only the first few failures are kept; a provider outage repeats one. */
const MAX_FAILURE_SAMPLES = 20;

/** What an enrichment pass over the jobs reports about the ones it could not read. */
export interface EnrichmentFailures {
  /** Jobs that kept their previous value because the read failed. */
  failed: number;
  failureSamples: string[];
}

/** Reads one job, or notes why it could not and keeps its previous value. */
export async function readOrKeep<T>(
  report: EnrichmentFailures,
  jobId: string | null,
  keepPrevious: () => T,
  read: () => Promise<T>,
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    report.failed += 1;
    if (report.failureSamples.length < MAX_FAILURE_SAMPLES) {
      report.failureSamples.push(
        `${jobId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    return keepPrevious();
  }
}
