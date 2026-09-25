import { extractJobFacts } from "./factExtraction";
import { combineFacts, descriptionFactsOf } from "./facts";
import type { PublishedJob } from "./schema";

import type { ExtractionCache } from "@/services/groundedExtraction";
import type { createStructuredResponse } from "@/services/openaiClient";

export const MAX_FACT_MODEL_CALLS_PER_RUN = 150;
const CONCURRENCY = 4;

export interface JobFactsReport {
  /** Jobs whose description was available to read this run. */
  withDescription: number;
  modelCalls: number;
  cacheHits: number;
  /** No model (no key) or the per-run call budget was spent; previous facts kept. */
  skipped: number;
  skippedReason: string | null;
  failed: number;
  inputTokens: number;
  outputTokens: number;
  rejections: number;
  /** The first rejection reasons, prefixed by job id. */
  rejectionSamples: string[];
  /** Published jobs carrying each fact after this run. */
  coverage: {
    pay: number;
    degree: number;
    experience: number;
    workMode: number;
    seniority: number;
    skills: number;
  };
}

class ModelUnavailableError extends Error {}

/**
 * Wraps the model call so the cache is always consulted first, and so a run
 * without a key or past its budget stops calling the model without failing.
 */
function budgetedCreate(
  create: typeof createStructuredResponse | null,
  maxCalls: number,
  report: JobFactsReport,
): typeof createStructuredResponse {
  return (options) => {
    if (create === null) {
      throw new ModelUnavailableError("OPENAI_API_KEY is not set");
    }
    if (report.modelCalls >= maxCalls) {
      throw new ModelUnavailableError(
        `model call budget of ${maxCalls} per run is spent`,
      );
    }
    report.modelCalls += 1;
    return create(options);
  };
}

function coverage(jobs: readonly PublishedJob[]): JobFactsReport["coverage"] {
  const count = (has: (job: PublishedJob) => boolean) =>
    jobs.filter(has).length;
  return {
    pay: count((job) => job.facts.pay !== null),
    degree: count((job) => job.facts.degree !== null),
    experience: count((job) => job.facts.experience !== null),
    workMode: count((job) => job.facts.workMode !== null),
    seniority: count((job) => job.facts.seniority !== null),
    skills: count((job) => job.facts.skills.length > 0),
  };
}

/**
 * Fills each job's facts from its hiring-system fields plus its description.
 * The extraction cache is keyed on the description text, so only new or
 * changed descriptions cost a model call. When the model is unavailable a job
 * keeps the description facts it had in the previous snapshot.
 */
export async function refreshJobFacts(
  jobs: readonly PublishedJob[],
  previousJobs: readonly PublishedJob[],
  options: {
    cache?: ExtractionCache;
    /** null when no model is configured; cache hits still apply. */
    create: typeof createStructuredResponse | null;
    maxCalls?: number;
  },
): Promise<{ jobs: PublishedJob[]; report: JobFactsReport }> {
  const report: JobFactsReport = {
    withDescription: 0,
    modelCalls: 0,
    cacheHits: 0,
    skipped: 0,
    skippedReason: null,
    failed: 0,
    inputTokens: 0,
    outputTokens: 0,
    rejections: 0,
    rejectionSamples: [],
    coverage: coverage([]),
  };
  const create = budgetedCreate(
    options.create,
    options.maxCalls ?? MAX_FACT_MODEL_CALLS_PER_RUN,
    report,
  );
  const previousById = new Map(
    previousJobs.map((job) => [job.id, job.facts] as const),
  );

  async function factsFor(job: PublishedJob): Promise<PublishedJob> {
    const previous = previousById.get(job.id) ?? job.facts;
    const keepPrevious = () => ({
      ...job,
      facts: combineFacts(
        job,
        descriptionFactsOf(previous),
        previous.descriptionHash,
      ),
    });
    if (!job.description || !job.title) {
      return keepPrevious();
    }
    report.withDescription += 1;
    try {
      const result = await extractJobFacts({
        title: job.title,
        description: job.description,
        url: job.applicationUrl ?? job.url ?? job.sourceId,
        cache: options.cache,
        create,
      });
      report.cacheHits += result.cached ? 1 : 0;
      report.inputTokens += result.usage?.inputTokens ?? 0;
      report.outputTokens += result.usage?.outputTokens ?? 0;
      report.rejections += result.rejected.length;
      for (const reason of result.rejected) {
        if (report.rejectionSamples.length < 50) {
          report.rejectionSamples.push(`${job.id}: ${reason}`);
        }
      }
      return {
        ...job,
        facts: combineFacts(job, result.facts, result.descriptionHash),
      };
    } catch (error) {
      if (error instanceof ModelUnavailableError) {
        report.skipped += 1;
        report.skippedReason = error.message;
      } else {
        report.failed += 1;
        if (report.rejectionSamples.length < 50) {
          report.rejectionSamples.push(
            `${job.id}: extraction failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
      return keepPrevious();
    }
  }

  const results = new Array<PublishedJob>(jobs.length);
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < jobs.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await factsFor(jobs[index]!);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker),
  );
  report.coverage = coverage(results);
  return { jobs: results, report };
}
