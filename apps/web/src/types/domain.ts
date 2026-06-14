// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — DOMAIN TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Shape of the entities. Rules live in DOMAIN.md.
// Naming-debt fields kept because consumers still depend on them:
//   - CachedScores.cohort_readiness    (services/scoring.ts writes it)
//   - email.coachDrafts                (api/builder/me/notifications)
//   - Builder.evidenceTrack            (api/builder/me/page-strength,
//                                       api/builders/[handle])
// Rename in a focused session that rewrites consumers too.

// ── Privacy ─────────────────────────────────────────────────────────

export type ProjectPrivacy = "private" | "link" | "public" | "encrypted";

// ── Project Collaboration ───────────────────────────────────────────

export type ProjectRole =
  | "lead"
  | "developer"
  | "designer"
  | "business"
  | "other";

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

// ── Project Stages ─────────────────────────────────────────────────

export type ProjectStage =
  | "idea"
  | "research"
  | "planning"
  | "building"
  | "testing"
  | "launching"
  | "scaling";

// ── Project Categories ─────────────────────────────────────────────

export type ProjectCategory =
  | "software"
  | "startup"
  | "design"
  | "research"
  | "ai-workflow"
  | "business"
  | "community"
  | "indie"
  | "open-source"
  | "creative"
  | "small-business"
  | "food-bev"
  | "retail"
  | "services"
  | "nonprofit"
  | "other";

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

// ── Cached Scores ───────────────────────────────────────────────────

export interface CachedScores {
  standout: number;
  ai_fluency: number;
  operator: number;
  internship_readiness: number;
  founder_potential: number;
  cohort_readiness: number;
}

// ── Builder ─────────────────────────────────────────────────────────

export interface Builder {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: Track;
  role: BuilderRole;
  mode: BuilderMode;
  /** Cached scores from last computation. */
  cachedScores?: CachedScores;
  /** When scores were last computed. */
  lastScoreAt?: Date;
  /**
   * Scan candidate keys the builder marked "never" — excluded from future
   * `buffalo scan` proposals. Synced from the CLI; see /api/builder/me/scan-ignore.
   */
  scanIgnoreKeys?: string[];
  /** Previous score snapshot for delta calculation. */
  previousScores?: CachedScores;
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
  githubAccessToken?: string; // encrypted, server-only
  githubStats?: GitHubStats;
  /** Selected repo html_urls to sync (commits → work entries). */
  githubSyncRepos?: string[];
  /** Whether GitHub sync should create work log entries automatically. */
  githubAutoLog?: boolean;
  // API key for MCP / external integrations
  apiKeyHash?: string; // SHA-256 hash, server-only
  hasApiKey?: boolean; // derived flag, safe for client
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

// ── Comments + Milestones (platform-level, project-linked) ─────────

export interface Comment {
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string | Date;
}

/**
 * Platform-level milestone — linked to a project.
 * Stored at builders/{uid}/milestones/{id}.
 * Feeds the journey section on /b/[handle].
 */
export interface Milestone {
  id: string;
  builderId: string;
  projectId?: string;
  shipped: string;
  learned: string;
  next: string;
  evidenceLinks?: string[];
  comments: Comment[];
  /** Primary source that produced this milestone. */
  source?: "manual" | "github" | "agent-draft";
  /** Provider-specific reference for idempotency/dedup. */
  sourceRef?: string;
  /** Firebase Storage URLs. */
  photoUrls?: string[];
  /** Numeric metric carried by this milestone, if any. */
  metric?: {
    label: string;
    value: number;
    unit: "usd" | "count" | "percent";
  };
  /** True if this was drafted by an agent. */
  agentDrafted?: boolean;
  /** Published iff non-null. Only published milestones render on /b/[handle]. */
  publishedAt?: Date;
  /** Edit distance from original agent draft, 0–1. */
  editDiffPct?: number;
  createdAt: Date;
}

// ── Work Entries ──────────────────────────────────────────────────

// "mcp" | "cli" | "agent" are integration writers (a builder's AI co-pilot or
// terminal). describeActor() in the hub work log renders them as "logged by
// your AI co-pilot" / "via buffalo push". Added per WORK-SPEC §2.1 step 2 now
// that the MCP server actually persists entries.
export type WorkEntrySource =
  | "github_commit"
  | "github_release"
  | "github_pr"
  | "github_issue"
  | "manual"
  | "mcp"
  | "cli"
  | "agent"
  | "rss"
  | "webhook"
  | "calendar"
  | "linear";

export type RawWorkEventSource =
  | "github_push"
  | "github_commit"
  | "github_release"
  | "mcp_call"
  | "cli_push"
  | "manual"
  | "artifact_parse";

export type RawWorkEventExtractionStatus =
  | "pending"
  | "extracted"
  | "ignored"
  | "needs_review";

export type WorkEntryContributionStatus =
  | "owned"
  | "self_logged_external"
  | "owner_requested"
  | "owner_email_verified"
  | "owner_claimed_project"
  | "contribution_confirmed"
  | "declined"
  | "expired"
  | "revoked";

export type WorkEntryExtractionConfidence = "high" | "medium" | "low";

export interface RawWorkEvent {
  id: string;
  builderId: string;
  source: RawWorkEventSource;
  sourceRef: string;
  occurredAt: Date;
  dateKey: string;
  projectId?: string;
  externalProjectRefId?: string;
  contributionRequestId?: string;
  rawTitle?: string;
  rawSummary?: string;
  rawUrl?: string;
  providerData?: Record<string, unknown>;
  extractionStatus: RawWorkEventExtractionStatus;
  visibility: "private";
  createdAt: Date;
}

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

export interface WorkEntry {
  id: string;
  builderId: string;
  projectId?: string; // linked via repo URL → Project.githubRepoUrl match
  rawEventIds?: string[];
  externalProjectRefId?: string;
  contributionRequestId?: string;
  contributionStatus?: WorkEntryContributionStatus;
  extractionConfidence?: WorkEntryExtractionConfidence;

  source: WorkEntrySource;

  githubData?: {
    sha?: string; // first 7 chars
    repoName: string;
    repoUrl: string;
    message?: string; // first line, 120 chars
    releaseTag?: string;
    releaseName?: string;
  };

  annotation?: string; // optional builder note
  title: string; // commit message, release name, or manual text
  visibility: "public" | "private";
  dateKey: string; // "2026-03-25" for render-time grouping

  // ── Narrative payload (folded from the former Milestone model) ──────
  // A work entry MAY carry a milestone-style narrative. When `narrative`
  // is present the entry is a "milestone-grade" update (a shipped/learned/
  // next reflection) rather than a bare log line; readers render it richer.
  // Storage convergence (WORK-SPEC §2.1): the separate `milestones`
  // collection folds into work entries via these optional fields, so the
  // record reads from one store instead of a service-layer union.
  narrative?: {
    shipped: string;
    learned: string;
    next: string;
  };
  /** Optional headline metric carried by a milestone-grade entry. */
  metric?: {
    label: string;
    value: number;
    unit: "usd" | "count" | "percent";
  };
  /** Evidence/photo URLs (Firebase Storage), carried from a folded milestone. */
  evidenceLinks?: string[];
  photoUrls?: string[];
  /** Provider/idempotency ref (e.g. commit sha, release tag, milestone sourceRef). */
  sourceRef?: string;
  /** True if an agent drafted this entry's narrative; preserved from Milestone. */
  agentDrafted?: boolean;
  /** Edit distance from the original agent draft, 0–1; preserved from Milestone. */
  editDiffPct?: number;

  occurredAt: Date; // when work happened
  createdAt: Date; // when captured in our system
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

// ── ProofSuggestion ─────────────────────────────────────────────────

export type ProofSuggestionStatus = "pending" | "approved" | "rejected";
export type ProofSuggestionKind = "milestone" | "evidence" | "claim" | "use";
export type ProofSuggestionSource =
  | "now_input"
  | "github"
  | "url"
  | "mcp"
  | "manual";

export interface ProofSuggestion {
  id: string;
  builderId: string;
  projectId?: string;
  kind: ProofSuggestionKind;
  source: ProofSuggestionSource;
  status: ProofSuggestionStatus;
  title: string;
  claim: string;
  evidenceUrls: string[];
  skills: string[];
  confidence: "low" | "medium" | "high";
  provenance: string;
  rawInput?: string;
  approvedWorkEntryId?: string;
  createdAt: Date;
  reviewedAt?: Date;
}

// ── Vouches ─────────────────────────────────────────────────────────

export interface Vouch {
  id: string;
  builderId: string;
  /** Optional project this vouch is specifically for. */
  projectId?: string;
  token: string;
  authorName: string | null;
  authorRole: string | null;
  text: string | null;
  /** How the voucher knows the builder (Classmate, Mentor, Client, …). */
  relationship?: string | null;
  /** What the builder actually contributed or built (≤ 200 chars). */
  contribution?: string | null;
  /** Why it mattered / what changed because of their work (≤ 300 chars). */
  outcome?: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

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
    /** Email me when a builder I follow ships a milestone. Default on. */
    follows?: boolean;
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
