import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";

export type MatchIntroduction = Pick<BuilderReadModel, "oneLiner" | "tags">;
type ProjectMatchInput = Pick<
  Project,
  "id" | "title" | "description" | "currentAsk" | "primarySkills"
> &
  Partial<Pick<Project, "category">>;

/** Something of yours that published work can be read against. */
export interface MatchSource {
  /** `null` for the introduction itself. */
  projectId: string | null;
  title: string;
  text: readonly (string | null | undefined)[];
}

export function builderMatchSources(
  introduction: MatchIntroduction | null,
  projects: readonly ProjectMatchInput[],
  includeCategory: boolean,
): MatchSource[] {
  const sources: MatchSource[] = projects.map((project) => ({
    projectId: project.id,
    title: project.title,
    text: [
      project.title,
      project.description,
      project.currentAsk,
      ...(includeCategory ? [project.category] : []),
      ...(project.primarySkills ?? []),
    ],
  }));
  if (introduction) {
    sources.push({
      projectId: null,
      title: "Your introduction",
      text: [introduction.oneLiner, ...introduction.tags],
    });
  }
  return sources;
}
