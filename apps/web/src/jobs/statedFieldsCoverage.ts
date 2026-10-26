import { factWorkMode } from "./facts";
import type { PublishedJob } from "./schema";
import { statedEmploymentType } from "./statedEmploymentType";
import { statedWorkMode } from "./statedWorkMode";

/**
 * How many published jobs leave work mode and employment type unknown, per
 * source, before and after the code statement readers run over the published
 * description text. It measures; it changes nothing. The refresh applies the
 * same readers to the hiring system's own text, so its numbers can differ a
 * little from these, which read the published Markdown.
 */
export interface SourceStatedCoverage {
  sourceId: string;
  jobs: number;
  withDescription: number;
  workModeUnknownBefore: number;
  workModeUnknownAfter: number;
  /** Jobs whose work mode the posting or its hiring system states (a fact, not a Jev decision). */
  workModeStatedBefore: number;
  workModeStatedAfter: number;
  /** Jobs whose stated mode differs from an accepted Jev classification it now replaces. */
  workModeOverridesClassification: number;
  employmentTypeUnknownBefore: number;
  employmentTypeUnknownAfter: number;
}

export function statedFieldsCoverage(
  jobs: readonly Pick<
    PublishedJob,
    | "id"
    | "sourceId"
    | "title"
    | "workMode"
    | "employmentType"
    | "facts"
    | "classified"
  >[],
  descriptions: ReadonlyMap<string, string>,
): SourceStatedCoverage[] {
  const bySource = new Map<string, SourceStatedCoverage>();
  for (const job of jobs) {
    const row = bySource.get(job.sourceId) ?? {
      sourceId: job.sourceId,
      jobs: 0,
      withDescription: 0,
      workModeUnknownBefore: 0,
      workModeUnknownAfter: 0,
      workModeStatedBefore: 0,
      workModeStatedAfter: 0,
      workModeOverridesClassification: 0,
      employmentTypeUnknownBefore: 0,
      employmentTypeUnknownAfter: 0,
    };
    bySource.set(job.sourceId, row);
    const text = job.id ? (descriptions.get(job.id) ?? null) : null;
    row.jobs += 1;
    row.withDescription += text ? 1 : 0;

    const mode = factWorkMode(job as PublishedJob);
    const hadFact = job.facts.workMode !== null;
    row.workModeStatedBefore += hadFact ? 1 : 0;
    row.workModeStatedAfter += hadFact ? 1 : 0;
    if (!hadFact) {
      const stated =
        job.workMode === "unknown" ? statedWorkMode(job.title, text) : null;
      row.workModeStatedAfter += stated ? 1 : 0;
      if (mode === "unknown") {
        row.workModeUnknownBefore += 1;
        row.workModeUnknownAfter += stated ? 0 : 1;
      } else if (stated && stated.value !== mode) {
        row.workModeOverridesClassification += 1;
      }
    }

    if (job.employmentType === "unknown") {
      row.employmentTypeUnknownBefore += 1;
      row.employmentTypeUnknownAfter += statedEmploymentType(job.title, text)
        ? 0
        : 1;
    }
  }
  return [...bySource.values()].sort((a, b) => b.jobs - a.jobs);
}
