import { hasActiveProjectShareToken } from "./visibility";

import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import type { Project } from "@/domain/projectContract";

interface ProjectPageOwner {
  readonly privacy?: "public" | "private" | "link";
  readonly shareToken?: string;
}
export function activeProfileShareToken(
  builder: ProjectPageOwner,
  token?: string,
): string | undefined {
  return token && builder.privacy === "link" && builder.shareToken === token
    ? token
    : undefined;
}
export function canReadPublicProjectPage(
  builder: ProjectPageOwner,
  project: Project,
  token?: string,
): boolean {
  const privacy = resolveBuilderPrivacy(builder.privacy);
  const projectPublic = project.privacy === "public";
  const projectToken = hasActiveProjectShareToken(project, token);
  if (privacy === "public") {
    return projectPublic || projectToken;
  }
  if (privacy === "link") {
    return (
      (Boolean(activeProfileShareToken(builder, token)) && projectPublic) ||
      projectToken
    );
  }
  return projectToken;
}
