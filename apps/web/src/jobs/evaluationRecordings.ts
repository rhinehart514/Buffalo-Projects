import { rmSync } from "node:fs";
import { join } from "node:path";

import {
  fileExtractionCache,
  type ExtractionCache,
} from "@/services/groundedExtraction";

export function evaluationRecordings(
  directory: string,
  live: boolean,
): ExtractionCache {
  const recordingsDirectory = join(directory, "recordings");
  const recordings = fileExtractionCache(recordingsDirectory);
  if (live) {
    rmSync(recordingsDirectory, { recursive: true, force: true });
    return {
      read: () => Promise.resolve(undefined),
      write: (key, value) => recordings.write(key, value),
    };
  }
  return recordings;
}
