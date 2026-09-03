// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — DOMAIN TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shape of the inherited entities. Services, tests, and rules own behavior.
// Naming-debt fields kept because consumers still depend on them:
//   - Builder.evidenceTrack            (api/builders/[handle])
// Rename in a focused session that rewrites consumers too.

// ── Single-sourced enums ────────────────────────────────────────────
// Privacy, role, stage, and category are authoritatively defined as Zod
// schemas in `@buffalo/schema`. They are re-exported here (identical unions,
// no divergence) so `@/types/domain` stays the app's import surface.

export type {
  ProjectPrivacy,
  ProjectRole,
  ProjectStage,
  ProjectCategory,
  ProjectCollaborator,
} from "@buffalo/schema";

// Imported locally too (not just re-exported) because the interfaces below
// reference these unions directly.
import type { Project as SchemaProject, ProjectRole } from "@buffalo/schema";

import type { BuilderPrivacy } from "@/domain/builderPrivacy";
import type { BuilderAccountStatus } from "@/domain/builderStatus";

export type { BuilderPrivacy } from "@/domain/builderPrivacy";

/**
 * The canonical Project shape is inferred from `@buffalo/schema`. Firestore's
 * server-side record may additionally carry a link credential; public and
 * authenticated DTOs project through `projectSchema` and omit it.
 */
export type Project = SchemaProject & { shareToken?: string };

export type ProjectInviteStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "expired";

/**
 * Tier an invite grants on accept. `collaborator` = secondary read access
 * (today's behavior); `co_owner` = an equal owner with content-edit rights who
 * shows the project on their own record. Undefined === "collaborator".
 */
export type ProjectInviteKind = "collaborator" | "co_owner";

export interface ProjectInvite {
  id: string;
  projectId: string;
  /** Storage-home Builder whose Project this invite can grant access to. */
  ownerId: string;
  inviterId: string;
  inviteeEmail?: string;
  inviteToken?: string;
  role: ProjectRole;
  /** Tier granted on accept. Undefined === "collaborator" (back-compat). */
  kind?: ProjectInviteKind;
  status: ProjectInviteStatus;
  createdAt: Date;
  respondedAt?: Date;
}

// ── Tracks ──────────────────────────────────────────────────────────

export type Track = "builder" | "operator";

export type BuilderRole = "builder" | "admin";

export type BuilderMode = "solo" | "alumni";

// ── Buffalo, NY anchor ─────────────────────────────────────────────

export type BuffaloSchool =
  | "ub"
  | "buff-state"
  | "canisius"
  | "dyouville"
  | "daemen"
  | "hilbert"
  | "niagara"
  | "trocaire"
  | "ecc"
  | "bryant-stratton"
  | "other";

export interface BuilderLocation {
  /** Free-text city — "Buffalo", "Niagara Falls", "Amherst", … */
  city?: string;
  /** Free-text neighborhood (initial release). */
  neighborhood?: string;
  /** Greater Western New York vs. anywhere else. */
  region: "wny" | "other";
}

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

export type DiscoveryOrgType =
  | "recruiter"
  | "accelerator"
  | "investor"
  | "grant"
  | "mentor";

export interface BuilderDiscoverySettings {
  enabled: boolean;
  allowedOrgTypes: DiscoveryOrgType[];
  searchableFields: {
    skills: boolean;
    school: boolean;
    location: boolean;
    graduationYear: boolean;
    metrics: boolean;
  };
  lastIndexedAt?: Date;
}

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

export interface GitHubStats {
  commitActivity: number[]; // 52 weeks, most recent last
  languages: Record<string, number>; // language -> bytes across repos
  totalStars: number;
  totalForks: number;
  repoCount: number;
  topRepos: Array<{
    name: string;
    url: string;
    stars: number;
    forks: number;
    language: string | null;
    description: string | null;
    updatedAt: string;
  }>;
  recentCommits: Array<{
    message: string;
    date: string;
    repo: string;
    sha: string;
  }>;
  releases: Array<{
    tag: string;
    name: string;
    date: string;
    repo: string;
  }>;
  syncedAt: string; // ISO string (Firestore-safe)
}

export interface LinkedInProfile {
  vanityHandle: string; // parsed from URL, e.g. "jacob-rhinehart"
  profileUrl: string; // full URL
  syncedAt: string; // ISO
}

// ── Student Identity ────────────────────────────────────────────────

export type Availability =
  | "internship"
  | "full-time"
  | "freelance"
  | "not-looking";

export type AITool =
  | "claude"
  | "chatgpt"
  | "gemini"
  | "copilot"
  | "cursor"
  | "v0"
  | "replit"
  | "lovable"
  | "n8n"
  | "zapier"
  | "make"
  | "other";

// ── Builder ─────────────────────────────────────────────────────────

/**
 * Server-only secret fields on a Builder. Segregated into their own interface
 * so they are NEVER interleaved with public profile fields and a public
 * serializer cannot leak them by accident. `BUILDER_SERVER_SECRET_KEYS` is the
 * single source of truth for "what must be stripped"; ordinary Builder reads
 * remove exactly these keys, and `BuilderReadModel` removes them at the type
 * level. Adding a secret here (and to the key tuple) keeps it out of that read
 * model. HTTP responses still use an explicit field allowlist.
 */
export interface BuilderServerSecrets {
  /** Encrypted GitHub OAuth access token. Server-only — never serialize. */
  githubAccessToken?: string;
  /** SHA-256 hash of the builder's API key. Server-only — never serialize. */
  apiKeyHash?: string;
  /** Expiry for the current API key. Server-only — never serialize. */
  apiKeyExpiresAt?: string;
  /** Encrypted Linear OAuth access token. Server-only — never serialize. */
  linearAccessToken?: string;
  /** Encrypted Linear webhook signing secret. Server-only — never serialize. */
  linearWebhookSecret?: string;
  /** Encrypted Google Calendar OAuth refresh token. Server-only — never serialize. */
  googleCalendarRefreshToken?: string;
  /** Hash of the inbound webhook token. Server-only — never serialize. */
  webhookTokenHash?: string;
}

/** The exact secret keys a public serializer must strip. Single-sourced. */
export const BUILDER_SERVER_SECRET_KEYS = [
  "githubAccessToken",
  "apiKeyHash",
  "apiKeyExpiresAt",
  "linearAccessToken",
  "linearWebhookSecret",
  "googleCalendarRefreshToken",
  "webhookTokenHash",
] as const satisfies ReadonlyArray<keyof BuilderServerSecrets>;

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

export interface Builder extends BuilderServerSecrets {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: Track;
  role: BuilderRole;
  mode: BuilderMode;
  /**
   * Scan candidate keys the builder marked "never" — excluded from future
   * `buffalo scan` proposals. Synced from the CLI; see /api/builder/me/scan-ignore.
   */
  scanIgnoreKeys?: string[];
  // Student identity — optional for legacy docs
  /**
   * Free-text school / program affiliation as the builder typed it.
   * Legacy docs stored this under `school: string`; the service layer
   * normalizes that legacy field onto `schoolName` on read so existing
   * data keeps working without a backfill.
   */
  schoolName?: string;
  /**
   * Buffalo-area school the builder self-identifies with. Distinct from
   * `schoolName` (free text) — this is the canonical enum used for
   * `/at/[school]` directory routes and Discover filtering.
   */
  school?: BuffaloSchool;
  /** Greater-Buffalo location anchor for `/in/buffalo` directory. */
  location?: BuilderLocation;
  major?: string;
  gradYear?: number;
  targetRoles?: string[];
  aiTools?: AITool[];
  availability?: Availability;
  /** IANA timezone used for scheduling and reminders. */
  timezone?: string;
  status?: BuilderAccountStatus;
  tags: string[];
  seekingTypes?: string[];
  projectUrl?: string;
  avatarUrl?: string;
  bio?: string;
  socialLinks?: {
    twitter?: string;
    linkedin?: string;
    github?: string;
    website?: string;
  };
  privacy: BuilderPrivacy;
  /** Allow public profile discovery outside direct links. Defaults to true. */
  showInDirectory?: boolean;
  /** Builder-controlled AI-native discovery preferences for org search. */
  discovery?: BuilderDiscoverySettings;
  /** Show work log on the public page. Defaults to true. */
  logVisible?: boolean;
  /** Curated public-record theme. See constants/profileThemes.ts. */
  theme?: "midnight" | "graphite" | "lake";
  shareToken?: string;
  defaultProjectId?: string;
  oneLiner?: string;
  metricLabel?: string;
  metricValue?: string;
  githubUsername?: string;
  githubRepoUrl?: string;
  projectUrlStatus?: "live" | "down" | "unknown";
  githubStats?: GitHubStats;
  /** Derived flag, safe for client: whether an API key exists. NOT a secret. */
  hasApiKey?: boolean;
  // LinkedIn integration (beyond auth — profile enrichment)
  linkedinProfile?: LinkedInProfile;
  /** Evidence-source-aware track. Coexists with existing `track`. */
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";
  /** Builder-maintained availability. */
  openTo?: Array<"hiring" | "collab" | "mentoring" | "feedback">;
  /** Optional on inherited records; persistence hydration normalizes when present. */
  createdAt?: Date;
  /** Optional on inherited records; never fabricate activity for missing data. */
  lastActiveAt?: Date;
}

// The legacy `Milestone` interface and its `Comment` companion were deleted
// here: storage converged onto `WorkEntry` (a "milestone" is a
// narrative-bearing WorkEntry read through `getPublicWorkLog`, not a separate
// collection). Nothing read or wrote the orphaned interfaces. The "milestone"
// STRING used as a source/type label in normalizers/routes is unrelated and
// stays as a compatibility boundary for the inherited object model.

// ── Work Entries ──────────────────────────────────────────────────
// The WorkEntry family is single-sourced in `@buffalo/schema` (Zod is the
// authoritative home). The schema owns the dateKey
// `^\d{4}-\d{2}-\d{2}$` format and WorkEntrySource union. The loose interfaces
// that used to live here were deleted; these re-exports preserve
// `@/types/domain` as the import surface the app already uses.
//
// "mcp" | "cli" | "agent" are integration writers (a builder's AI co-pilot or
// terminal). describeActor() in the hub work log renders them as "logged by
// your AI co-pilot" / "via buffalo push".
export type {
  WorkEntry,
  WorkEntrySource,
  WorkEntryExtractionConfidence,
  WorkEntryVisibility,
  WorkEntryNarrative,
  WorkEntryMetric,
  WorkEntryGithubData,
} from "@buffalo/schema";

// The orphaned `ProofSuggestion` type family was deleted here — its runtime was
// already gone and nothing imported the types.

// ── Vouches ─────────────────────────────────────────────────────────
// Single-sourced in `@buffalo/schema`. The schema is the authoritative shape
// (voucher-supplied fields are `string | null`: null while pending, non-empty
// once redeemed; `completedAt` is null until redeemed). The loose interface
// that used to diverge here is gone.

export type { Vouch } from "@buffalo/schema";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LEGACY / AUTH TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ── Auth User (Firebase Auth state, distinct from Builder entity) ───

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}
