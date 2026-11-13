import { projectPath } from "./paths";

const GITHUB_REPO =
  /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/iu;

/**
 * Where a stored Project opens now: the page of the repository it names. A
 * Project and its repository are tied by that address, never by name. With no
 * repository there is no page to open, so this is null.
 */
export function legacyProjectPath(
  project: { readonly githubRepoUrl?: string | undefined } | null | undefined,
): string | null {
  const match = GITHUB_REPO.exec(project?.githubRepoUrl ?? "");
  if (!match) {
    return null;
  }
  return projectPath({ id: `${match[1]}/${match[2]}` });
}
