import { z } from "zod";

import { builderPrivacySchema, type BuilderPrivacy } from "./builderPrivacy";
import { builderAccountStatusSchema } from "./builderStatus";
import { readLegacyBuilderWebUrl } from "./builderUrlSafety";
import { storedDateSchema } from "./storedDate";

import { PROFILE_THEMES } from "@/constants/profileThemes";
export type { BuilderPrivacy } from "./builderPrivacy";

// ── Tracks ──────────────────────────────────────────────────────────

export const trackSchema = z.enum(["builder", "operator"]);
export type Track = z.infer<typeof trackSchema>;

export const builderRoleSchema = z.enum(["builder", "admin"]);
export type BuilderRole = z.infer<typeof builderRoleSchema>;

export const builderModeSchema = z.enum(["solo", "alumni"]);
export type BuilderMode = z.infer<typeof builderModeSchema>;

// ── Buffalo, NY anchor ─────────────────────────────────────────────

export const buffaloSchoolSchema = z.enum([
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
export type BuffaloSchool = z.infer<typeof buffaloSchoolSchema>;

export type BuilderLocation = NonNullable<
  z.infer<typeof builderDocumentSchema.shape.location>
>;

export const BUFFALO_SCHOOL_LABELS: Record<BuffaloSchool, string> = {
  ub: "University at Buffalo",
  "buff-state": "SUNY Buffalo State",
  canisius: "Canisius University",
  dyouville: "D'Youville University",
  daemen: "Daemen University",
  hilbert: "Hilbert College",
  niagara: "Niagara University",
  trocaire: "Trocaire College",
  ecc: "Erie Community College",
  "bryant-stratton": "Bryant & Stratton",
  other: "Other / Outside Buffalo",
};

export const discoveryOrgTypeSchema = z.enum([
  "recruiter",
  "accelerator",
  "investor",
  "grant",
  "mentor",
]);
export type DiscoveryOrgType = z.infer<typeof discoveryOrgTypeSchema>;

export type BuilderDiscoverySettings = NonNullable<
  z.infer<typeof discoverySchema>
>;

export interface ProofVisibilitySummary {
  handle: string;
  name: string;
  oneLiner?: string;
  avatarUrl?: string;
  projectCount: number;
  updateCount: number;
  vouchCount: number;
  readinessLabel: string;
  featuredReason: string;
  latestActivityAt?: Date;
}

// ── Integration Stats ────────────────────────────────────────────

export type GitHubStats = NonNullable<z.infer<typeof githubStatsSchema>>;

export type LinkedInProfile = NonNullable<
  z.infer<typeof builderDocumentSchema.shape.linkedinProfile>
>;

// ── Student Identity ────────────────────────────────────────────────

export const availabilitySchema = z.enum([
  "internship",
  "full-time",
  "freelance",
  "not-looking",
]);
export type Availability = z.infer<typeof availabilitySchema>;

export const aiToolSchema = z.enum([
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
]);
export type AITool = z.infer<typeof aiToolSchema>;

// ── Builder ─────────────────────────────────────────────────────────

/**
 * Server-only secret fields on a Builder. Segregated into their own schema
 * so they are NEVER interleaved with public profile fields and a public
 * serializer cannot leak them by accident. `BUILDER_SERVER_SECRET_KEYS` is the
 * single source of truth for "what must be stripped"; ordinary Builder reads
 * remove exactly these keys, and `BuilderReadModel` removes them at the type
 * level. Adding a secret to the schema keeps it out of that read
 * model. HTTP responses still use an explicit field allowlist.
 */
export const builderServerSecretsSchema = z.object({
  githubAccessToken: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().optional(),
  ),
  apiKeyHash: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().optional(),
  ),
  apiKeyExpiresAt: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().optional(),
  ),
  linearAccessToken: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().optional(),
  ),
  linearWebhookSecret: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().optional(),
  ),
  googleCalendarRefreshToken: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().optional(),
  ),
  webhookTokenHash: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().optional(),
  ),
});
export type BuilderServerSecrets = z.infer<typeof builderServerSecretsSchema>;
export const BUILDER_SERVER_SECRET_KEYS = Object.freeze(
  builderServerSecretsSchema.keyof().options,
);

/**
 * Ordinary server-side Builder read with provider credentials removed.
 * HTTP boundaries must still use a purpose-built DTO: this shape contains
 * private profile data and may contain the link-sharing token.
 */
export type BuilderReadModel = Omit<
  Builder,
  (typeof BUILDER_SERVER_SECRET_KEYS)[number]
>;

/**
 * Exact fields allowed in the authenticated browser's Builder response.
 * Integrations store intentionally untyped fields on the Builder document;
 * a new stored field must not become browser data by accident.
 */
export const CLIENT_SAFE_BUILDER_KEYS = [
  "uid",
  "name",
  "handle",
  "email",
  "track",
  "role",
  "mode",
  "scanIgnoreKeys",
  "schoolName",
  "school",
  "location",
  "major",
  "gradYear",
  "targetRoles",
  "aiTools",
  "availability",
  "timezone",
  "status",
  "tags",
  "seekingTypes",
  "projectUrl",
  "avatarUrl",
  "bio",
  "socialLinks",
  "privacy",
  "showInDirectory",
  "discovery",
  "logVisible",
  "theme",
  "defaultProjectId",
  "oneLiner",
  "metricLabel",
  "metricValue",
  "githubUsername",
  "githubRepoUrl",
  "projectUrlStatus",
  "githubStats",
  "hasApiKey",
  "linkedinProfile",
  "evidenceTrack",
  "openTo",
  "createdAt",
  "lastActiveAt",
] as const satisfies ReadonlyArray<keyof BuilderReadModel>;

export type ClientSafeBuilder = Pick<
  BuilderReadModel,
  (typeof CLIENT_SAFE_BUILDER_KEYS)[number]
>;

export type Builder = Omit<
  z.infer<typeof builderDocumentSchema>,
  "profilePublic" | "disabled" | "school" | "privacy"
> & {
  uid: string;
  school?: BuffaloSchool;
  privacy: BuilderPrivacy;
  hasApiKey?: boolean;
};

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
  allowedOrgTypes: z.array(discoveryOrgTypeSchema),
  searchableFields: z.object({
    skills: z.boolean(),
    school: z.boolean(),
    location: z.boolean(),
    graduationYear: z.boolean(),
    metrics: z.boolean(),
  }),
  lastIndexedAt: storedDateSchema,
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

export const builderDocumentSchema = z.object({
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
    trackSchema.default("builder"),
  ),
  role: z.preprocess(
    (value) => (value === null ? undefined : value),
    builderRoleSchema.default("builder"),
  ),
  mode: z.preprocess(
    (value) => (value === "cohort" ? "solo" : value),
    builderModeSchema.default("solo"),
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
    z.array(aiToolSchema).optional(),
  ),
  availability: z.preprocess(
    (value) => (value === null ? undefined : value),
    availabilitySchema.optional(),
  ),
  timezone: optionalString,
  status: z.preprocess(
    (value) => (value === null ? undefined : value),
    builderAccountStatusSchema.optional(),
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
  theme: z.preprocess((value) => {
    if (value === null) {
      return undefined;
    }
    // Compatibility for records saved before the blue-only palette shipped.
    return value === "indigo" ? "lake" : value;
  }, z.enum(PROFILE_THEMES).optional()),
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
  createdAt: storedDateSchema,
  lastActiveAt: storedDateSchema,
  ...builderServerSecretsSchema.shape,
});
