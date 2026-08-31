interface ShareableProject {
  privacy?: string | null;
  shareToken?: string | null;
}

interface VisibleProjectCandidate extends ShareableProject {
  id: string;
  ownerPageHidden?: string[];
}

/** A Project token is an access credential only while privacy is link-only. */
export function hasActiveProjectShareToken(
  project: ShareableProject,
  token?: string,
): boolean {
  return Boolean(
    token &&
    project.privacy === "link" &&
    project.shareToken &&
    project.shareToken === token,
  );
}

export function isProjectPubliclyVisible(
  project: ShareableProject,
  token?: string,
): boolean {
  return (
    project.privacy === "public" || hasActiveProjectShareToken(project, token)
  );
}

export function resolveVisibleProjectIds(
  builderId: string,
  projects: VisibleProjectCandidate[],
  token?: string,
): Set<string> {
  return new Set(
    projects
      .filter(
        (project) =>
          isProjectPubliclyVisible(project, token) &&
          !(project.ownerPageHidden ?? []).includes(builderId),
      )
      .map((project) => project.id),
  );
}
