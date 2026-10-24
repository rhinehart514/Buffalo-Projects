/**
 * Sources we stopped reading. Their collector records sit under
 * excludedFromP0 in gtm/jobs-research/wave4-p0-collector-configs.json, so
 * nothing new is collected; this list also takes down what they already
 * published instead of letting it age out. Matched on the source, not the
 * employer: the same employer's postings from another source stay.
 */
export const PAUSED_SOURCES: ReadonlyArray<{
  sourceId: string;
  pausedOn: string;
  reason: string;
}> = [
  {
    sourceId: "university-at-buffalo-www-ubjobs-buffalo-edu-postings-search",
    pausedOn: "2026-10-23",
    reason: "robots.txt on www.ubjobs.buffalo.edu disallows all crawlers",
  },
  {
    sourceId:
      "suny-buffalo-state-university-jobs-buffalostate-edu-postings-search",
    pausedOn: "2026-10-23",
    reason: "robots.txt on jobs.buffalostate.edu disallows all crawlers",
  },
  {
    sourceId: "erie-county-medical-center-ecmc-www-ecmc-edu-careers",
    pausedOn: "2026-10-23",
    reason: "robots.txt on the UKG board disallows */JobBoardView",
  },
  {
    sourceId: "people-inc-www-people-inc-org-careers",
    pausedOn: "2026-10-23",
    reason: "robots.txt on the UKG board disallows */JobBoardView",
  },
];

const PAUSED = new Set(PAUSED_SOURCES.map((source) => source.sourceId));

export function isFromPausedSource(job: { sourceId: string }): boolean {
  return PAUSED.has(job.sourceId);
}
