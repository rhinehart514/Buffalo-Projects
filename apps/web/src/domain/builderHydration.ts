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

  return {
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
    ...(stored.scanIgnoreKeys ? { scanIgnoreKeys: stored.scanIgnoreKeys } : {}),
    ...(stored.schoolName || legacySchoolName
      ? { schoolName: stored.schoolName?.trim() || legacySchoolName }
      : {}),
    ...(schoolResult.success ? { school: schoolResult.data } : {}),
    ...(stored.location ? { location: stored.location } : {}),
    ...(stored.major !== undefined ? { major: stored.major } : {}),
    ...(stored.gradYear !== undefined ? { gradYear: stored.gradYear } : {}),
    ...(stored.targetRoles ? { targetRoles: stored.targetRoles } : {}),
    ...(stored.aiTools ? { aiTools: stored.aiTools } : {}),
    ...(stored.availability ? { availability: stored.availability } : {}),
    ...(stored.timezone !== undefined ? { timezone: stored.timezone } : {}),
    ...(status ? { status } : {}),
    ...(stored.seekingTypes ? { seekingTypes: stored.seekingTypes } : {}),
    ...(stored.projectUrl !== undefined
      ? { projectUrl: stored.projectUrl }
      : {}),
    ...(stored.avatarUrl !== undefined ? { avatarUrl: stored.avatarUrl } : {}),
    ...(stored.bio !== undefined ? { bio: stored.bio } : {}),
    ...(stored.socialLinks ? { socialLinks: stored.socialLinks } : {}),
    ...(stored.showInDirectory !== undefined
      ? { showInDirectory: stored.showInDirectory }
      : {}),
    ...(stored.discovery ? { discovery: stored.discovery } : {}),
    ...(stored.logVisible !== undefined
      ? { logVisible: stored.logVisible }
      : {}),
    ...(stored.theme ? { theme: stored.theme } : {}),
    ...(stored.shareToken !== undefined
      ? { shareToken: stored.shareToken }
      : {}),
    ...(stored.defaultProjectId !== undefined
      ? { defaultProjectId: stored.defaultProjectId }
      : {}),
    ...(stored.oneLiner !== undefined ? { oneLiner: stored.oneLiner } : {}),
    ...(stored.metricLabel !== undefined
      ? { metricLabel: stored.metricLabel }
      : {}),
    ...(stored.metricValue !== undefined
      ? { metricValue: stored.metricValue }
      : {}),
    ...(stored.githubUsername !== undefined
      ? { githubUsername: stored.githubUsername }
      : {}),
    ...(stored.githubRepoUrl !== undefined
      ? { githubRepoUrl: stored.githubRepoUrl }
      : {}),
    ...(stored.projectUrlStatus
      ? { projectUrlStatus: stored.projectUrlStatus }
      : {}),
    ...(stored.githubStats ? { githubStats: stored.githubStats } : {}),
    ...(stored.linkedinProfile
      ? { linkedinProfile: stored.linkedinProfile }
      : {}),
    ...(stored.evidenceTrack ? { evidenceTrack: stored.evidenceTrack } : {}),
    ...(stored.openTo ? { openTo: stored.openTo } : {}),
    ...(stored.createdAt ? { createdAt: stored.createdAt } : {}),
    ...(stored.lastActiveAt ? { lastActiveAt: stored.lastActiveAt } : {}),
  };
}
