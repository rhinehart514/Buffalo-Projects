import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";

export type MatchIntroduction = Pick<BuilderReadModel, "oneLiner" | "tags">;
type ProjectMatchInput = Pick<
  Project,
  "id" | "title" | "description" | "currentAsk" | "primarySkills"
> &
  Partial<Pick<Project, "category" | "githubRepoUrl">>;

/** Something of yours that published work can be read against. */
export interface MatchSource {
  /** `null` for the introduction itself. */
  projectId: string | null;
  title: string;
  /** The repository the Project names as its evidence, as `owner/name`. */
  repo?: string | null;
  text: readonly (string | null | undefined)[];
}

/** `owner/name` from a GitHub repository address, or nothing when it is not one. */
export function repositoryOf(url: string | null | undefined): string | null {
  const found =
    /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/iu.exec(
      url?.trim() ?? "",
    );
  return found ? `${found[1]}/${found[2]}` : null;
}

export function builderMatchSources(
  introduction: MatchIntroduction | null,
  projects: readonly ProjectMatchInput[],
  includeCategory: boolean,
): MatchSource[] {
  const sources: MatchSource[] = projects.map((project) => ({
    projectId: project.id,
    title: project.title,
    repo: repositoryOf(project.githubRepoUrl),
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
