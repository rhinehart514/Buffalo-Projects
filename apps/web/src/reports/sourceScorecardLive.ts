import { JOBS_ACCURACY_HISTORY } from "./accuracyHistory";
import { buildSourceScorecard, type SourceScorecard } from "./sourceScorecard";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

let cached: SourceScorecard | null = null;

/**
 * The scorecard for the deployed snapshot and accuracy history. Both are
 * fixed for a deploy, so it is computed once per server process.
 */
export function publishedSourceScorecard(): SourceScorecard {
  cached ??= buildSourceScorecard(
    PUBLISHED_JOBS_SNAPSHOT,
    JOBS_ACCURACY_HISTORY,
  );
  return cached;
}
