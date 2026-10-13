import { z } from "zod";

import { builderPrivacySchema } from "@/domain/builderPrivacy";
import { readLegacyBuilderWebUrl } from "@/domain/builderUrlSafety";
import type { BuilderReadModel } from "@/types/domain";

const buffaloSchoolSchema = z.enum([
  "ub",
  "buff-state",
  "canisius",
  "dyouville",
  "daemen",
  "hilbert",
  "niagara",
  "trocaire",
  "ecc",
  "bryant-stratton",
  "other",
]);

const optionalString = z.preprocess(
  (value) => (value === null ? undefined : value),
  z.string().optional(),
);
const optionalBoolean = z.preprocess(
  (value) => (value === null ? undefined : value),
  z.boolean().optional(),
);
const optionalNumber = z.preprocess(
  (value) => (value === null ? undefined : value),
  z.number().finite().optional(),
);
const optionalStringArray = z.preprocess(
  (value) => (value === null ? undefined : value),
  z.array(z.string()).optional(),
);

function invalidStoredDate(): Date {
  return new Date(Number.NaN);
}

function normalizeStoredDate(value: unknown): Date | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (value instanceof Date) {
    return value;
  }
  try {
    const timestampLike = value as { toDate?: () => Date };
    if (
      typeof value === "object" &&
      "toDate" in value &&
      typeof timestampLike.toDate === "function"
    ) {
      const converted = timestampLike.toDate();
      return converted instanceof Date ? converted : invalidStoredDate();
    }
  } catch {
    return invalidStoredDate();
  }
  if (typeof value === "string" || typeof value === "number") {
    return new Date(value);
  }
  return invalidStoredDate();
}

const optionalStoredDate = z.preprocess(
  normalizeStoredDate,
  z.date().optional(),
);

const optionalLegacyWebUrl = z.preprocess(
  readLegacyBuilderWebUrl,
  z.string().optional(),
);

const legacySocialLinksSchema = z.preprocess(
  (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return undefined;
    }
    const links = value as Record<string, unknown>;
    const hydratedLinks = {
      twitter: readLegacyBuilderWebUrl(links["twitter"]),
      linkedin: readLegacyBuilderWebUrl(links["linkedin"]),
      github: readLegacyBuilderWebUrl(links["github"]),
      website: readLegacyBuilderWebUrl(links["website"]),
    };
    return Object.values(hydratedLinks).some(Boolean)
      ? hydratedLinks
      : undefined;
  },
  z
    .object({
      twitter: z.string().optional(),
      linkedin: z.string().optional(),
      github: z.string().optional(),
      website: z.string().optional(),
    })
    .optional(),
);

const discoverySchema = z.object({
  enabled: z.boolean(),
  allowedOrgTypes: z.array(
    z.enum(["recruiter", "accelerator", "investor", "grant", "mentor"]),
  ),
  searchableFields: z.object({
    skills: z.boolean(),
    school: z.boolean(),
    location: z.boolean(),
    graduationYear: z.boolean(),
    metrics: z.boolean(),
  }),
  lastIndexedAt: optionalStoredDate,
});

const githubStatsSchema = z.object({
  commitActivity: z.array(z.number()),
  languages: z.record(z.string(), z.number()),
  totalStars: z.number(),
  totalForks: z.number(),
  repoCount: z.number(),
  topRepos: z.preprocess(
    (value) => {
      if (!Array.isArray(value)) {
        return value;
      }
      const repos: unknown[] = value;
      return repos.flatMap((repo) => {
        if (!repo || typeof repo !== "object" || Array.isArray(repo)) {
          return [repo];
        }
        const record = repo as Record<string, unknown>;
        const url = readLegacyBuilderWebUrl(record["url"]);
        return url ? [{ ...record, url }] : [];
      });
    },
    z.array(
      z.object({
        name: z.string(),
        url: z.string(),
        stars: z.number(),
        forks: z.number(),
        language: z.string().nullable(),
        description: z.string().nullable(),
        updatedAt: z.string(),
      }),
    ),
  ),
  recentCommits: z.array(
    z.object({
      message: z.string(),
      date: z.string(),
      repo: z.string(),
      sha: z.string(),
    }),
  ),
  releases: z.array(
    z.object({
      tag: z.string(),
      name: z.string(),
      date: z.string(),
      repo: z.string(),
    }),
  ),
  syncedAt: z.string(),
});

const builderDocumentSchema = z.object({
  name: z.string().trim().min(1),
  handle: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().trim().default(""),
  ),
  email: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().trim().default(""),
  ),
  track: z.preprocess(
    (value) => (value === "explorer" ? "builder" : value),
    z.enum(["builder", "operator"]).default("builder"),
  ),
  role: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.enum(["builder", "admin"]).default("builder"),
  ),
  mode: z.preprocess(
    (value) => (value === "cohort" ? "solo" : value),
    z.enum(["solo", "alumni"]).default("solo"),
  ),
  tags: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.array(z.string()).default([]),
  ),
  privacy: z.preprocess(
    (value) => (value === null ? undefined : value),
    builderPrivacySchema.optional(),
  ),
  profilePublic: optionalBoolean,
  disabled: optionalBoolean,
  scanIgnoreKeys: optionalStringArray,
  schoolName: optionalString,
  school: optionalString,
  location: z.preprocess(
    (value) => (value === null ? undefined : value),
    z
      .object({
        city: optionalString,
        neighborhood: optionalString,
        region: z.enum(["wny", "other"]),
      })
      .optional(),
  ),
  major: optionalString,
  gradYear: optionalNumber,
  targetRoles: optionalStringArray,
  aiTools: z.preprocess(
    (value) => (value === null ? undefined : value),
    z
      .array(
        z.enum([
          "claude",
          "chatgpt",
          "gemini",
          "copilot",
          "cursor",
          "v0",
          "replit",
          "lovable",
          "n8n",
          "zapier",
          "make",
          "other",
        ]),
      )
      .optional(),
  ),
  availability: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.enum(["internship", "full-time", "freelance", "not-looking"]).optional(),
  ),
  timezone: optionalString,
  status: z.preprocess(
    (value) => (value === null ? undefined : value),
    z
      .enum([
        "active",
        "completed",
        "suspended",
        "deleted",
        "disabled",
        "deleting",
      ])
      .optional(),
  ),
  seekingTypes: optionalStringArray,
  projectUrl: optionalLegacyWebUrl,
  avatarUrl: optionalLegacyWebUrl,
  bio: optionalString,
  socialLinks: legacySocialLinksSchema,
  showInDirectory: optionalBoolean,
  discovery: z.preprocess(
    (value) => (value === null ? undefined : value),
    discoverySchema.optional(),
  ),
  logVisible: optionalBoolean,
  theme: z.preprocess(
    (value) => {
      if (value === null) {
        return undefined;
      }
      // Compatibility for records saved before the blue-only palette shipped.
      return value === "indigo" ? "lake" : value;
    },
    z.enum(["midnight", "graphite", "lake"]).optional(),
  ),
  shareToken: optionalString,
  defaultProjectId: optionalString,
  oneLiner: optionalString,
  metricLabel: optionalString,
  metricValue: optionalString,
  githubUsername: optionalString,
  githubRepoUrl: optionalLegacyWebUrl,
  projectUrlStatus: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.enum(["live", "down", "unknown"]).optional(),
  ),
  githubStats: z.preprocess(
    (value) => (value === null ? undefined : value),
    githubStatsSchema.optional(),
  ),
  linkedinProfile: z.preprocess(
    (value) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return undefined;
      }
      const profile = value as Record<string, unknown>;
      const profileUrl = readLegacyBuilderWebUrl(profile["profileUrl"]);
      return profileUrl ? { ...profile, profileUrl } : undefined;
    },
    z
      .object({
        vanityHandle: z.string(),
        profileUrl: z.string(),
        syncedAt: z.string(),
      })
      .optional(),
  ),
  evidenceTrack: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.enum(["code", "product", "content", "service", "impact"]).optional(),
  ),
  openTo: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.array(z.enum(["hiring", "collab", "mentoring", "feedback"])).optional(),
  ),
  createdAt: optionalStoredDate,
  lastActiveAt: optionalStoredDate,
  githubAccessToken: optionalString,
  apiKeyHash: optionalString,
  apiKeyExpiresAt: optionalString,
  linearAccessToken: optionalString,
  linearWebhookSecret: optionalString,
  googleCalendarRefreshToken: optionalString,
  webhookTokenHash: optionalString,
});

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
    privacy:
      stored.privacy ?? (stored.profilePublic === true ? "public" : "private"),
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
