import type { Workspace } from '@/types';

// Returns a sanitized object containing only fields allowed in the public directory
// Note: Firestore-specific Timestamp conversion is handled at the call site.
export function toPublicProjectFields(workspace: Workspace): Record<string, unknown> {
  const safe: Record<string, unknown> = {
    code: workspace.code,
    projectName: workspace.projectName,
    description: workspace.description || workspace.projectDescription || '',
    projectDescription: workspace.projectDescription || workspace.description || '',
    createdAt: workspace.createdAt,
    lastModified: workspace.lastModified,
    isPublic: true,
    viewCount: workspace.viewCount ?? 0,
    likeCount: workspace.likeCount ?? 0,
    commentCount: workspace.commentCount ?? 0,
  };

  if (workspace.publicLink) safe['publicLink'] = workspace.publicLink;
  if (workspace.category) safe['category'] = workspace.category;
  if (workspace.stage) safe['stage'] = workspace.stage;
  if (workspace.location) safe['location'] = workspace.location;
  if (workspace.tags) safe['tags'] = workspace.tags;
  if (workspace.teamMembers) safe['teamMembers'] = workspace.teamMembers;
  if (workspace.milestones) safe['milestones'] = workspace.milestones;
  if (workspace.assets) safe['assets'] = workspace.assets;
  if (workspace.embeds) safe['embeds'] = workspace.embeds;
  if (workspace.creator) safe['creator'] = workspace.creator;

  return safe;
}
