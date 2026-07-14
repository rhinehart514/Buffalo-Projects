// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — DOMAIN TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shape of the entities. Rules live in DOMAIN.md.
// Naming-debt fields kept because consumers still depend on them:
//   - email.coachDrafts                (api/builder/me/notifications)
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

export function isBuffaloSchool(value: unknown): value is BuffaloSchool {
  return (
    typeof value === "string" &&
    (BUFFALO_SCHOOL_SLUGS as readonly string[]).includes(value)
  );
}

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
  applicationAssets?: {
    resumeBullet?: string;
    linkedinDescription?: string;
    internshipParagraph?: string;
    grantSummary?: string;
    founderProgramBlurb?: string;
    coldEmailSnippet?: string;
    interviewTalkingPoints?: string[];
  };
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
   * THEIR OWN public /b/[handle]. Absence = shown. Hiding only affects the
   * hider's page and never changes `privacy`.
   */
  ownerPageHidden?: string[];
  /**
   * Curation placement from the synthesis session / owner toolbar. Drives the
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
}

/** The exact secret keys a public serializer must strip. Single-sourced. */
export const BUILDER_SERVER_SECRET_KEYS = [
  "githubAccessToken",
  "apiKeyHash",
] as const satisfies ReadonlyArray<keyof BuilderServerSecrets>;

/** A Builder with every server-only secret removed — safe to send to clients. */
export type PublicBuilder = Omit<
  Builder,
  (typeof BUILDER_SERVER_SECRET_KEYS)[number]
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
  profileViews?: number;
  githubStats?: GitHubStats;
  /** Selected repo html_urls to sync (commits → work entries). */
  githubSyncRepos?: string[];
  /** Whether GitHub sync should create work log entries automatically. */
  githubAutoLog?: boolean;
  /** Derived flag, safe for client: whether an API key exists. NOT a secret. */
  hasApiKey?: boolean;
  // LinkedIn integration (beyond auth — profile enrichment)
  linkedinProfile?: LinkedInProfile;
  /** Evidence-source-aware track. Coexists with existing `track`. */
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";
  /** Builder-maintained availability. */
  openTo?: Array<"hiring" | "collab" | "mentoring" | "feedback">;
  /**
   * Default cohort match signals — copied onto a new Membership at apply time,
   * then editable per-cohort (what you're stuck on changes cohort to cohort).
   * See MatchSignals and the cohort-first MISSION.
   */
  matchSignals?: MatchSignals;
  /** Cached standout score for decay detection. Updated by score-decay cron. */
  cachedStandoutScore?: number;
  /** Last time we notified this builder about score decay. */
  scoreDecayedAt?: Date;
  createdAt: Date;
  lastActiveAt: Date;
}

// ── Cohort (the engine) ─────────────────────────────────────────────
// The cohort is the center of the cohort-first product: ONE matched group of
// 4-6 builders, paired on what they're stuck on and want to learn next, meeting
// on a rhythm with a weekly speaker who's done it. Flat by design — one Cohort
// is one room (no pods); multi-group nesting can come later if it ever scales.
// Nothing here fabricates people: a Cohort/Membership/Speaker exists only once a
// real builder applies or an operator creates it.

/** Rough self-assessed level for the thing you're building. */
export type SkillLevel = "new" | "some" | "experienced";

/**
 * The four signals an operator reviews when forming a room. They live per-cohort on Membership
 * (what you're stuck on changes), with a default copy on the Builder profile.
 */
export interface MatchSignals {
  /** What you're stuck on right now. */
  stuckOn: string;
  /** What you want to learn next. */
  wantToLearnNext: string;
  /** What you're currently building. */
  currentBuild: string;
  /** Rough self-assessed level for what you're building. */
  skillLevel: SkillLevel;
  /** What this builder can offer the rest of the room. */
  canHelpWith?: string;
}

/** Private intake context used by the operator when forming a room. */
export interface CohortApplicationDetails {
  /** When the builder can reliably meet. Free text until real patterns emerge. */
  availability?: string;
  /** Authenticated account email, copied for the operator's intake view. */
  contactEmail?: string;
  /** Optional work sample. GitHub is one possible source, never a gate. */
  artifactUrl?: string;
  artifactDescription?: string;
}

export type CohortStatus =
  | "forming" // applicants gathering / being matched
  | "active" // running on its rhythm
  | "completed";

export type CohortCadence = "weekly" | "biweekly";

export interface Cohort {
  id: string;
  /** Human label, e.g. "Buffalo · Fall 2026". */
  name: string;
  status: CohortStatus;
  cadence: CohortCadence;
  /** Optional theme/topic; artifact-agnostic by default (founder decision). */
  theme?: string;
  /** Target group size; the offer is 4-6. */
  targetSize?: number;
  startsAt?: Date;
  createdAt: Date;
  /** Operator/admin uid who created the cohort. */
  createdBy: string;
}

export type MembershipStatus =
  | "applied" // pending applicant, not yet matched into a cohort
  | "matched" // confirmed into a cohort
  | "active"
  | "completed"
  | "withdrawn";

export type MembershipRole = "member" | "facilitator";

/**
 * A builder's membership in a cohort, and — before they're matched — their
 * application. An applicant exists as an `applied` membership with `cohortId`
 * null until an operator confirms them into a Cohort. Carries the per-cohort
 * signals the operator uses to form a useful room.
 */
export interface Membership {
  id: string;
  builderId: string;
  /** Null while pending (applied); set when matched into a cohort. */
  cohortId: string | null;
  status: MembershipStatus;
  role: MembershipRole;
  signals: MatchSignals;
  /** Application-only context. Remains private to the builder and operators. */
  application?: CohortApplicationDetails;
  /** How they came in — e.g. an event ref, "waitlist", or "direct". */
  source?: string;
  appliedAt: Date;
  matchedAt?: Date;
  activatedAt?: Date;
  completedAt?: Date;
  withdrawnAt?: Date;
}

export type SpeakerSource = "alum" | "operator" | "mentor" | "external";

/**
 * The weekly speaker who's done it. A Speaker is only ever a real person an
 * operator adds — never fabricated.
 */
export interface Speaker {
  id: string;
  name: string;
  /** One line on what they built / why they're in the room. */
  didIt: string;
  source?: SpeakerSource;
  /** Optional link to their work or profile. */
  url?: string;
}

export type CohortSessionStatus = "scheduled" | "done" | "canceled";

export interface CohortSession {
  id: string;
  cohortId: string;
  /** 1-based session number in the cohort's run. */
  index: number;
  scheduledAt: Date;
  /** Where the room meets. Kept private to confirmed members. */
  meetingUrl?: string;
  /** The assigned weekly speaker, once set. */
  speaker?: Speaker;
  /** Short agenda / focus for the session. */
  focus?: string;
  status: CohortSessionStatus;
}

/**
 * A member's small weekly state. This is not a feed: one member has one
 * replaceable check-in per session so the room can prepare useful help.
 */
export interface CohortCheckIn {
  id: string;
  cohortId: string;
  sessionId: string;
  builderId: string;
  currentBuild: string;
  blocker: string;
  helpRequested: string;
  commitment: string;
  latestWorkTitle?: string;
  latestWorkUrl?: string;
  updatedAt: Date;
}

// The legacy `Milestone` interface and its `Comment` companion were deleted
// here: storage converged onto `WorkEntry` (a "milestone" is a
// narrative-bearing WorkEntry read through `getPublicWorkLog`, not a separate
// collection). Nothing read or wrote the orphaned interfaces. The "milestone"
// STRING used as a source/type label in normalizers/routes is unrelated and
// stays. See DOMAIN.md §"Object model".

// ── Work Entries ──────────────────────────────────────────────────
// The WorkEntry family is single-sourced in `@buffalo/schema` (Zod is the
// authoritative home). The schema encodes invariants prose used to carry:
// the dateKey `^\d{4}-\d{2}-\d{2}$` format, the WorkEntrySource union, and
// the ownership rule (an entry is owned to a Project XOR contributed to an
// ExternalProjectRef — both-set is rejected by `workEntrySchema`). The loose
// interfaces that used to live here were deleted; these re-exports preserve
// `@/types/domain` as the import surface the app already uses.
//
// "mcp" | "cli" | "agent" are integration writers (a builder's AI co-pilot or
// terminal). describeActor() in the hub work log renders them as "logged by
// your AI co-pilot" / "via buffalo push".
export type {
  WorkEntry,
  WorkEntrySource,
  WorkEntryContributionStatus,
  WorkEntryExtractionConfidence,
  WorkEntryVisibility,
  WorkEntryNarrative,
  WorkEntryMetric,
  WorkEntryGithubData,
  RawWorkEvent,
  RawWorkEventSource,
  RawWorkEventExtractionStatus,
} from "@buffalo/schema";

export interface WorkActivityHeatMapDay {
  dateKey: string;
  total: number;
  sources: {
    github: number;
    mcp: number;
    cli: number;
    manual: number;
    artifact: number;
  };
}

export interface ExternalProjectRef {
  id: string;
  builderId: string;
  title: string;
  description?: string;
  sourceUrl?: string;
  githubRepoUrl?: string;
  ownerEmail?: string;
  ownerName?: string;
  canonicalOwnerId?: string;
  canonicalProjectId?: string;
  ownershipStatus:
    | "unclaimed"
    | "owner_requested"
    | "owner_email_verified"
    | "owner_claimed_project"
    | "declined"
    | "expired";
  createdAt: Date;
  updatedAt: Date;
}

export interface ContributionRequest {
  id: string;
  requesterId: string;
  externalProjectRefId: string;
  workEntryIds: string[];
  ownerEmail: string;
  ownerName?: string;
  tokenHash: string;
  tokenExpiresAt: Date;
  status:
    | "draft"
    | "owner_requested"
    | "owner_email_verified"
    | "owner_claimed_project"
    | "contribution_confirmed"
    | "declined"
    | "expired"
    | "revoked";
  canonicalOwnerId?: string;
  canonicalProjectId?: string;
  confirmedRole?: ProjectRole;
  declinedReason?: string;
  createdAt: Date;
  updatedAt: Date;
  requestedAt?: Date;
  reviewedAt?: Date;
}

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

export interface Organization {
  id: string;
  name: string;
  slug: string; // URL-safe identifier
  type?: OrgType;
  logoUrl?: string;
  websiteUrl?: string;
  contactEmail?: string;
  contactName?: string;
  linkedinUrl?: string;
  description?: string;
  howToWork?: string;
  status?: OrgStatus;
  memberUids: string[];
  createdBy: string;
  createdAt: Date;
}

// ── Metric (subcollection: builders/{uid}/metrics/{id}) ──────────────

export type MetricLabel =
  | "monthly_revenue"
  | "followers"
  | "subscribers"
  | "orders"
  | "reviews"
  | "rating"
  | "users"
  | "mrr"
  | "custom";

export type MetricUnit = "usd" | "count" | "percent" | "rating";

export type MetricSource = "manual";

export interface Metric {
  id: string;
  builderId: string;
  projectId?: string;
  label: MetricLabel;
  /** Set when label === 'custom'. */
  customLabel?: string;
  value: number;
  unit: MetricUnit;
  source: MetricSource;
  recordedAt: Date;
  /** For range metrics (e.g. monthly revenue). */
  periodStart?: Date;
  periodEnd?: Date;
  sourceRef?: string;
}

// ── WebhookDelivery (top-level: webhookDeliveries/{id}) ──────────────

export type WebhookProvider = "github";

export type WebhookProcessedStatus = "ok" | "skipped" | "failed";

export interface WebhookDelivery {
  /** `${provider}_${providerEventId}` for idempotency. */
  id: string;
  provider: WebhookProvider;
  providerEventId: string;
  receivedAt: Date;
  signatureValid: boolean;
  /** Firebase Storage path for large payloads. */
  bodyStoragePath?: string;
  /** Small payloads inline. */
  bodyInline?: Record<string, unknown>;
  processedAt?: Date;
  processedStatus?: WebhookProcessedStatus;
  processError?: string;
  createdMilestoneIds?: string[];
  createdWorkEntryIds?: string[];
}

// ── Notifications ───────────────────────────────────────────────────

export type NotificationType = "comment" | "mention" | "intro" | "view";

export interface Notification {
  id: string;
  userId: string;
  projectId: string;
  projectSlug?: string;
  projectName?: string;
  type: NotificationType;
  actorId: string;
  actorName: string;
  actorAvatarUrl?: string;
  message: string;
  read: boolean;
  createdAt: string;
  readAt?: string;
  link?: string;
}

// ── NotificationPreference ──────────────────────────────────────────

export interface NotificationPreference {
  builderId: string;
  email: {
    /** Password resets, invites — always true in UI. */
    transactional: boolean;
    coachDrafts: boolean;
    podActivity: boolean;
    vouchRequests: boolean;
    viewNotifications: boolean;
    weeklyDigest: boolean;
    alumniNetwork: boolean;
    /** Opportunity match alerts. */
    opportunityMatches?: boolean;
    /** Marketing / product updates. */
    marketing?: boolean;
  };
  updatedAt: Date;
}

// ── VouchToken (top-level: vouchTokens/{token}) ──────────────────────

export interface VouchToken {
  /** The opaque token string. Used as doc ID. */
  token: string;
  builderId: string;
  /** When the vouch was generated/shared. */
  createdAt: Date;
  /** If redeemed, the resulting vouch doc id. */
  redeemedVouchId?: string;
  redeemedAt?: Date;
}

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
  notificationsEnabled?: boolean;
  isMentor?: boolean;
  emailNotifications?: boolean;
  onboardingCompleted?: boolean;
}
