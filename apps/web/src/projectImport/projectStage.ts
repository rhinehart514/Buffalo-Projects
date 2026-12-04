import { LINKED_OWNER, choiceFor, gridIdOf, type ImportState } from "./model";
import { importedStage, type ProductStage, stageWords } from "./productState";
import { gridProjects } from "./profileGrid";

/** A Project's Stage as a public read may show it. */
export interface PublicStage {
  readonly stage: ProductStage;
  /** "Live", "Building · quiet". */
  readonly word: string;
  readonly quiet: boolean;
  /** "Live · answered 6 h ago". */
  readonly line: string;
}

/** A Project, by the id its Grid entry was tied to. */
export interface StagedProject {
  readonly id: string;
}

/**
 * The Stage a public read shows for a Project: the Grid's, read from the
 * repository its Grid entry is, and only when the owner let that repository
 * out. A Project with no public repository on the Grid has no public Stage;
 * nobody's word stands in for it, and a thing added by address or by name
 * has none either. Opens, answers and Results stay the owner's, so a public
 * read never reaches Used or Paid.
 */
export function publicStageFor(
  project: StagedProject,
  state: ImportState | null,
  nowMs: number,
): PublicStage | null {
  const gridId = state ? gridIdOf(state, project.id) : undefined;
  if (!gridId || !state) {
    return null;
  }
  const row = gridProjects(state, "public").find(
    (entry) =>
      entry.project.fullName === gridId && entry.project.owner !== LINKED_OWNER,
  );
  if (!row) {
    return null;
  }
  // The address the owner gave counts, read the same way: never a preview.
  const read = importedStage(
    row.project,
    nowMs,
    undefined,
    choiceFor(state, row.project).site,
  );
  return {
    stage: read.stage,
    word: stageWords(read),
    quiet: read.quiet,
    line: read.line,
  };
}
