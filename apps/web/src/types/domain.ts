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
} from "@buffalo/schema";

// Imported locally too (not just re-exported) because the interfaces below
// reference these unions directly.
import type {
  ProjectPrivacy,
  ProjectRole,
  ProjectStage,
  ProjectCategory,
} from "@buffalo/schema";

export interface ProjectCollaborator {
  builderId: string;
  role: ProjectRole;
  joinedAt: Date;
  invitedBy: string;
}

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

export type BuilderLifecycleStatus = "student" | "alumni" | "non-student";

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

export const BUFFALO_SCHOOL_SLUGS = Object.keys(
  BUFFALO_SCHOOL_LABELS,
) as BuffaloSchool[];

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

// ProjectStage and ProjectCategory are re-exported from `@buffalo/schema` at
// the top of this file (single-sourced enums).

// ── Project (subcollection: builders/{uid}/projects/{projectId}) ────

export interface Project {
  id: string;
  builderId: string;
  slug?: string;
  title: string;
  description: string;
  privacy: ProjectPrivacy;
  shareToken?: string; // nanoid(21) for link-sharing
  stage?: ProjectStage;
  builderRole?: string;
  category?: ProjectCategory;
  primarySkills?: string[];
  currentAsk?: string;
  proofStatements?: string[];
  skillEvidence?: Array<{
    skill: string;
    evidence: string;
    source?: "manual" | "github" | "milestone" | "vouch" | "metric";
  }>;
  projectUrl?: string;
  githubRepoUrl?: string;
  projectUrlStatus?: "live" | "down" | "unknown";
  coverImageUrl?: string;
  metricLabel?: string;
  metricValue?: string;
  order: number;
  /** Which external sources feed evidence into THIS project. */
  evidenceBindings?: {
    githubRepo?: string; // "user/repo"
    customUrls?: string[];
  };
  /** Page-section visibility overrides on /b/[handle]/p/[slug]. */
  pageConfig?: {
    showMetrics: boolean;
    showActivity: boolean;
    showCanvas: boolean;
    featuredMilestoneIds: string[];
  };
  /** Project collaborators (beyond the owner). */
  collaborators?: ProjectCollaborator[];
  /** Denormalized collaborator UIDs for Firestore rule checks. */
  collaboratorIds?: string[];
  /**
   * Equal co-owners beyond the storage-home builder (`builderId`). Co-owners
   * have equal content-edit rights and show the project on their own
   * /b/[handle]. Does NOT include `builderId`. Denormalized flat id array so
   * Firestore rules and the collectionGroup `array-contains` query that
   * surfaces the project on a co-owner's page can use it.
   */
  coOwnerIds?: string[];
  /** Per-owner credit blurb, keyed by uid (covers builderId + every coOwnerId). */
  ownerContributions?: Record<string, string>;
  /**
   * Uids (any owner, incl. `builderId`) who have hidden this project from
   * THEIR OWN public /b/[handle]. This remains for backwards compatibility
   * with the original hide control and never changes `privacy`.
   */
  ownerPageHidden?: string[];
  /**
   * Co-owner UIDs who explicitly opted into showing this project on their own
   * public /b/[handle]. Co-owner page presence is fail-closed: absence is
   * private, even when ownerPageHidden is absent.
   */
  ownerPageVisible?: string[];
  /**
   * Curation placement from the owner toolbar. Drives the
   * calm-register record layout: `featured` = the single strongest project
   * rendered flat at the top of `/b/[handle]`; `foreground` = the inspectable
   * project grid; `quiet` = the de-emphasized kept-quiet strip. Absence =
   * `foreground`. Independent of `privacy` — a `quiet` project is still as
   * public as its `privacy` allows; quiet means de-emphasized, not hidden.
   * Rank WITHIN a tier is the existing `order` field.
   */
  curation?: "featured" | "foreground" | "quiet";
  /** Roles the project owner is looking to fill. */
  openRoles?: ProjectRole[];
  createdAt: Date;
  lastActiveAt: Date;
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
 * single source of truth for "what must be stripped"; `toPublicBuilder` /
 * `stripSensitiveFields` strip exactly these keys, and `PublicBuilder` is the
 * Builder shape with them removed at the type level. Adding a secret here
 * (and to the key tuple) is all it takes to keep it off every public surface.
 */
export interface BuilderServerSecrets {
  /** Encrypted GitHub OAuth access token. Server-only — never serialize. */
  githubAccessToken?: string;
  /** SHA-256 hash of the builder's API key. Server-only — never serialize. */
  apiKeyHash?: string;
  /** Encrypted Linear OAuth access token. Server-only — never serialize. */
  linearAccessToken?: string;
  /** Encrypted Linear webhook signing secret. Server-only — never serialize. */
  linearWebhookSecret?: string;
  /** Encrypted Google Calendar OAuth refresh token. Server-only — never serialize. */
  googleCalendarRefreshToken?: string;
}

/** The exact secret keys a public serializer must strip. Single-sourced. */
export const BUILDER_SERVER_SECRET_KEYS = [
  "githubAccessToken",
  "apiKeyHash",
  "linearAccessToken",
  "linearWebhookSecret",
  "googleCalendarRefreshToken",
] as const satisfies ReadonlyArray<keyof BuilderServerSecrets>;

/** A Builder with every server-only secret removed — safe to send to clients. */
export type PublicBuilder = Omit<
  Builder,
  (typeof BUILDER_SERVER_SECRET_KEYS)[number]
>;

/**
 * Fields allowed in the authenticated builder response. This is deliberately
 * an allowlist rather than a spread of the Firestore document: integrations
 * store a few intentionally untyped fields on the builder document, and a
 * new provider credential must not become client data by accident.
 */
export type ClientSafeBuilder = Omit<PublicBuilder, "shareToken">;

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
  /** Where the builder sits in the school-to-work arc. */
  lifecycleStatus?: BuilderLifecycleStatus;
  major?: string;
  gradYear?: number;
  targetRoles?: string[];
  aiTools?: AITool[];
  availability?: Availability;
  /** IANA timezone used for scheduling and reminders. */
  timezone?: string;
  status?: "active" | "completed";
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
  privacy: ProjectPrivacy;
  /** Allow public profile discovery outside direct links. Defaults to true. */
  showInDirectory?: boolean;
  /** Builder-controlled AI-native discovery preferences for org search. */
  discovery?: BuilderDiscoverySettings;
  /** Show work log on the public page. Defaults to true. */
  logVisible?: boolean;
  sectionOrder?: string[];
  /** Curated public-record theme. See constants/profileThemes.ts. */
  theme?: "midnight" | "graphite" | "indigo";
  shareToken?: string;
  defaultProjectId?: string;
  oneLiner?: string;
  metricLabel?: string;
  metricValue?: string;
  metricUpdatedAt?: Date;
  githubUsername?: string;
  githubRepoUrl?: string;
  projectUrlStatus?: "live" | "down" | "unknown";
  projectUrlLastChecked?: Date;
  projectScreenshotUrl?: string;
  githubStats?: GitHubStats;
  /** Derived flag, safe for client: whether an API key exists. NOT a secret. */
  hasApiKey?: boolean;
  // LinkedIn integration (beyond auth — profile enrichment)
  linkedinProfile?: LinkedInProfile;
  /** Evidence-source-aware track. Coexists with existing `track`. */
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";
  /** Builder-maintained availability. */
  openTo?: Array<"hiring" | "collab" | "mentoring" | "feedback">;
  /** Cached standout score for decay detection. Updated by score-decay cron. */
  cachedStandoutScore?: number;
  /** Last time we notified this builder about score decay. */
  scoreDecayedAt?: Date;
  createdAt: Date;
  lastActiveAt: Date;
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

// ── Organizations ───────────────────────────────────────────────────

export type OrgType =
  | "accelerator"
  | "vc"
  | "employer"
  | "university"
  | "nonprofit"
  | "community"
  | "government";

export type OrgStatus = "pending" | "approved" | "active";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LEGACY / AUTH TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ── Auth User (Firebase Auth state, distinct from Builder entity) ───

export interface SocialLink {
  platform: string;
  url: string;
}

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  createdAt?: string;
  lastLoginAt?: string;
  firstName?: string;
  lastName?: string;
  bio?: string;
  buffaloConnection?: string;
  areasOfInterest?: string[];
  skills?: string[];
  socialLinks?: SocialLink[];
  theme?: "dark" | "light";
  isMentor?: boolean;
  onboardingCompleted?: boolean;
}
