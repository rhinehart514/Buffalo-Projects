import { buffaloSchoolSchema, builderDocumentSchema } from "./builderContract";

import type { BuilderReadModel } from "@/domain/builderContract";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";

export class BuilderHydrationError extends Error {
  constructor(readonly builderId: string) {
    super(`Malformed Builder document: ${builderId}`);
    this.name = "BuilderHydrationError";
  }
}

/** Validate and normalize one stored Builder without returning credentials. */
export function hydrateBuilderDocument(
  builderId: string,
  data: unknown,
): BuilderReadModel {
  const result = builderDocumentSchema.safeParse(data);
  if (!result.success) {
    throw new BuilderHydrationError(builderId);
  }
  const stored = result.data;
  const schoolResult = buffaloSchoolSchema.safeParse(stored.school);
  const legacySchoolName =
    !schoolResult.success && stored.school?.trim()
      ? stored.school.trim()
      : undefined;
  const status = stored.disabled === true ? "disabled" : stored.status;

  const builder: BuilderReadModel = {
    uid: builderId,
    name: stored.name,
    handle: stored.handle,
    email: stored.email,
    track: stored.track,
    role: stored.role,
    mode: stored.mode,
    tags: stored.tags,
    privacy: resolveBuilderPrivacy(stored.privacy, stored.profilePublic),
    hasApiKey: Boolean(stored.apiKeyHash),
  };

  if (stored.scanIgnoreKeys) {
    builder.scanIgnoreKeys = stored.scanIgnoreKeys;
  }
  if (stored.schoolName !== undefined) {
    // An explicit empty canonical value records the Builder clearing affiliation.
    builder.schoolName = stored.schoolName.trim();
  } else if (legacySchoolName) {
    builder.schoolName = legacySchoolName;
  }
  if (schoolResult.success) {
    builder.school = schoolResult.data;
  }
  if (stored.location) {
    builder.location = stored.location;
  }
  if (stored.major !== undefined) {
    builder.major = stored.major;
  }
  if (stored.gradYear !== undefined) {
    builder.gradYear = stored.gradYear;
  }
  if (stored.targetRoles) {
    builder.targetRoles = stored.targetRoles;
  }
  if (stored.aiTools) {
    builder.aiTools = stored.aiTools;
  }
  if (stored.availability) {
    builder.availability = stored.availability;
  }
  if (stored.timezone !== undefined) {
    builder.timezone = stored.timezone;
  }
  if (status) {
    builder.status = status;
  }
  if (stored.seekingTypes) {
    builder.seekingTypes = stored.seekingTypes;
  }
  if (stored.projectUrl !== undefined) {
    builder.projectUrl = stored.projectUrl;
  }
  if (stored.avatarUrl !== undefined) {
    builder.avatarUrl = stored.avatarUrl;
  }
  if (stored.bio !== undefined) {
    builder.bio = stored.bio;
  }
  if (stored.socialLinks) {
    builder.socialLinks = stored.socialLinks;
  }
  if (stored.showInDirectory !== undefined) {
    builder.showInDirectory = stored.showInDirectory;
  }
  if (stored.discovery) {
    builder.discovery = stored.discovery;
  }
  if (stored.logVisible !== undefined) {
    builder.logVisible = stored.logVisible;
  }
  if (stored.theme) {
    builder.theme = stored.theme;
  }
  if (stored.shareToken !== undefined) {
    builder.shareToken = stored.shareToken;
  }
  if (stored.defaultProjectId !== undefined) {
    builder.defaultProjectId = stored.defaultProjectId;
  }
  if (stored.oneLiner !== undefined) {
    builder.oneLiner = stored.oneLiner;
  }
  if (stored.metricLabel !== undefined) {
    builder.metricLabel = stored.metricLabel;
  }
  if (stored.metricValue !== undefined) {
    builder.metricValue = stored.metricValue;
  }
  if (stored.githubUsername !== undefined) {
    builder.githubUsername = stored.githubUsername;
  }
  if (stored.githubRepoUrl !== undefined) {
    builder.githubRepoUrl = stored.githubRepoUrl;
  }
  if (stored.projectUrlStatus) {
    builder.projectUrlStatus = stored.projectUrlStatus;
  }
  if (stored.githubStats) {
    builder.githubStats = stored.githubStats;
  }
  if (stored.linkedinProfile) {
    builder.linkedinProfile = stored.linkedinProfile;
  }
  if (stored.evidenceTrack) {
    builder.evidenceTrack = stored.evidenceTrack;
  }
  if (stored.openTo) {
    builder.openTo = stored.openTo;
  }
  if (stored.createdAt) {
    builder.createdAt = stored.createdAt;
  }
  if (stored.lastActiveAt) {
    builder.lastActiveAt = stored.lastActiveAt;
  }

  return builder;
}
