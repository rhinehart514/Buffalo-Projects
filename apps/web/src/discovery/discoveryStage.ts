import {
  DISCOVERY_PROJECT_STAGES,
  type DiscoveryProjectStage,
} from "./discoverySearchContract";

import type { Project } from "@/domain/projectContract";
import type { ImportState } from "@/projectImport/model";
import { publicStageFor } from "@/projectImport/projectStage";

/**
 * A Project's Stage as discovery shows it: the Grid's, read from the public
 * repository the Project names. None without that evidence; a typed stage
 * never counts.
 */
export function discoveryStageFor(
  project: Project,
  grid: ImportState | null,
  nowMs: number = Date.now(),
): DiscoveryProjectStage | null {
  const stage = publicStageFor(project, grid, nowMs)?.stage;
  return DISCOVERY_PROJECT_STAGES.find((known) => known === stage) ?? null;
}
