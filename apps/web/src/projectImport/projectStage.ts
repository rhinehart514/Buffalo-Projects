import type { ImportState } from "./model";
import { importedStage, type ProductStage, stageWords } from "./productState";
import { gridProjects } from "./profileGrid";

import { repositoryOf } from "@/projects/matchingEvidence";

/** A Project's Stage as a public read may show it. */
export interface PublicStage {
  readonly stage: ProductStage;
  /** "Live", "Building · quiet". */
  readonly word: string;
  readonly quiet: boolean;
  /** "Live · answered 6 h ago". */
  readonly line: string;
}

/** What a Project names as its evidence on the Grid. */
export interface StagedProject {
  readonly githubRepoUrl?: string | null;
  readonly evidenceBindings?: { readonly githubRepo?: string | null } | null;
}

function repoOf(project: StagedProject): string | null {
  return (
    repositoryOf(project.githubRepoUrl) ??
    project.evidenceBindings?.githubRepo?.trim() ??
    null
  );
}

/**
 * The Stage a public read shows for a Project: the Grid's, read from the
 * repository the Project names, and only when the owner let that repository
 * out. A Project with no public repository on the Grid has no public Stage;
 * nobody's word stands in for it. Opens, answers and Results stay the
 * owner's, so a public read never reaches Used or Paid.
 */
export function publicStageFor(
  project: StagedProject,
  state: ImportState | null,
  nowMs: number,
): PublicStage | null {
  const repo = repoOf(project)?.toLowerCase();
  if (!repo || !state) {
    return null;
  }
  const row = gridProjects(state, "public").find(
    (entry) => entry.project.fullName.toLowerCase() === repo,
  );
  if (!row) {
    return null;
  }
  const read = importedStage(row.project, nowMs);
  return {
    stage: read.stage,
    word: stageWords(read),
    quiet: read.quiet,
    line: read.line,
  };
}
