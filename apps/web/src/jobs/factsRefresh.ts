import { descriptionMarkdown } from "./description";
import { scoreJobFacts, selectJobFacts } from "./descriptionFacts";
import { combineFacts, descriptionFactsOf } from "./facts";
import type { PublishedJob } from "./schema";

import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  emptyJevStats,
  mapLimited,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

export interface JobFactsReport extends JevStats {
  /** Jobs whose description was available to read this run. */
  withDescription: number;
  read: number;
  /** No runner and no cached answer: the previous snapshot's facts were kept. */
  kept: number;
  failed: number;
  failureSamples: string[];
  wallMs: number;
  /** Jobs whose description facts gained each field this run, versus the previous snapshot. */
  gained: Coverage;
  /** Published jobs carrying each fact after this run. */
  coverage: Coverage;
}

interface Coverage {
  pay: number;
  experience: number;
  workMode: number;
  deadline: number;
  skills: number;
  shifts: number;
  hoursPerWeek: number;
  licenses: number;
  entryLevel: number;
  benefits: number;
  signOnBonus: number;
}

function coverage(jobs: readonly PublishedJob[]): Coverage {
  const count = (has: (job: PublishedJob) => boolean) =>
    jobs.filter(has).length;
  return {
    pay: count((job) => job.facts.pay !== null),
    experience: count((job) => job.facts.experience !== null),
    workMode: count((job) => job.facts.workMode !== null),
    deadline: count((job) => job.facts.deadline !== null),
    skills: count((job) => job.facts.skills.length > 0),
    shifts: count((job) => job.facts.shifts.length > 0),
    hoursPerWeek: count((job) => job.facts.hoursPerWeek !== null),
    licenses: count((job) => job.facts.licenses.length > 0),
    entryLevel: count((job) => job.facts.entryLevel !== null),
    benefits: count((job) => job.facts.benefits.length > 0),
    signOnBonus: count((job) => job.facts.signOnBonus !== null),
  };
}

function gained(before: PublishedJob["facts"], after: PublishedJob["facts"]) {
  return {
    pay: before.pay === null && after.pay !== null,
    experience: before.experience === null && after.experience !== null,
    workMode: before.workMode === null && after.workMode !== null,
    deadline: before.deadline === null && after.deadline !== null,
    skills: before.skills.length === 0 && after.skills.length > 0,
    shifts: before.shifts.length === 0 && after.shifts.length > 0,
    hoursPerWeek: before.hoursPerWeek === null && after.hoursPerWeek !== null,
    licenses: before.licenses.length === 0 && after.licenses.length > 0,
    entryLevel: before.entryLevel === null && after.entryLevel !== null,
    benefits: before.benefits.length === 0 && after.benefits.length > 0,
    signOnBonus: before.signOnBonus === null && after.signOnBonus !== null,
  };
}

/**
 * Fills each job's facts from its hiring-system fields plus its description.
 * Jev's answers are cached per request (field, spans, and question), so an
 * unchanged description costs nothing. Without a runner and a cached answer,
 * or when a call fails, a job keeps the description facts it had last run.
 */
export async function refreshJobFacts(
  jobs: readonly PublishedJob[],
  previousJobs: readonly PublishedJob[],
  options: { run: JevRunner | null; cache?: ExtractionCache; now: Date },
): Promise<{ jobs: PublishedJob[]; report: JobFactsReport }> {
  const started = Date.now();
  const stats = emptyJevStats();
  const report: JobFactsReport = {
    ...stats,
    withDescription: 0,
    read: 0,
    kept: 0,
    failed: 0,
    failureSamples: [],
    wallMs: 0,
    gained: coverage([]),
    coverage: coverage([]),
  };
  const previousById = new Map(
    previousJobs.map((job) => [job.id, job.facts] as const),
  );

  const results = await mapLimited(jobs, MAX_FACTS_IN_FLIGHT, async (job) => {
    const previous = previousById.get(job.id) ?? job.facts;
    const keepPrevious = (): PublishedJob => ({
      ...job,
      facts: combineFacts(
        job,
        descriptionFactsOf(previous),
        previous.descriptionHash,
        descriptionMarkdown,
      ),
    });
    if (!job.description || !job.title) {
      return keepPrevious();
    }
    report.withDescription += 1;
    try {
      const scores = await scoreJobFacts(
        {
          title: job.title,
          location: job.location.display,
          description: job.description,
          reference: options.now,
        },
        { run: options.run, cache: options.cache, stats },
      );
      if (scores === null) {
        report.kept += 1;
        return keepPrevious();
      }
      report.read += 1;
      const facts = combineFacts(
        job,
        selectJobFacts(scores),
        scores.descriptionHash,
        descriptionMarkdown,
      );
      for (const [field, gain] of Object.entries(gained(previous, facts))) {
        report.gained[field as keyof Coverage] += gain ? 1 : 0;
      }
      return { ...job, facts };
    } catch (error) {
      report.failed += 1;
      if (report.failureSamples.length < 20) {
        report.failureSamples.push(
          `${job.id}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      return keepPrevious();
    }
  });

  Object.assign(report, stats);
  report.wallMs = Date.now() - started;
  report.coverage = coverage(results);
  return { jobs: results, report };
}

const MAX_FACTS_IN_FLIGHT = 20;
