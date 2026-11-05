import { PAUSED_JOB_SOURCES } from "./sourceRegistry";

export const PAUSED_SOURCES: ReadonlyArray<{
  sourceId: string;
  pausedOn: string;
  reason: string;
}> = PAUSED_JOB_SOURCES;

const PAUSED = new Set(PAUSED_SOURCES.map((source) => source.sourceId));

export function isFromPausedSource(job: { sourceId: string }): boolean {
  return PAUSED.has(job.sourceId);
}
