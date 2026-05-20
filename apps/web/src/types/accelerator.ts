// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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

export interface ProjectInvite {
  id: string;
  projectId: string;
  inviterId: string;
  inviteeEmail?: string;
  inviteToken?: string;
  role: ProjectRole;
  status: ProjectInviteStatus;
  createdAt: Date;
  respondedAt?: Date;
}

// ── Tracks ──────────────────────────────────────────────────────────

export type Track = "builder" | "creator" | "explorer" | "operator";

export type BuilderRole = "builder" | "admin";

export type BuilderMode = "solo" | "alumni";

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

// ── Weeks (kept for milestone ordering on legacy entries) ──────────

export type Week = 1 | 2 | 3 | 4 | 5;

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

// ── Launch control plane ───────────────────────────────────────────

export type LaunchGoal =
  | "internship"
  | "grant"
  | "accelerator"
  | "mentor"
  | "users"
  | "collaborators"
  | "demo_day";

export type LaunchStatus =
  | "draft"
  | "ready"
  | "launched"
  | "paused"
  | "completed";

export type CampaignChannel =
  | "email"
  | "linkedin"
  | "qr"
  | "resume"
  | "application"
  | "mentor"
  | "direct";

export type ResponseEventType =
  | "page_view"
  | "demo_click"
  | "github_click"
  | "supporting_artifact_click"
  | "contact_click"
  | "share_click"
  | "vouch_click"
  | "opportunity_click"
  | "application_asset_copy"
  | "launch_created"
  | "launch_sent"
  | "campaign_created"
  | "update_published";

export type ProjectUpdateStatus =
  | "draft"
  | "published"
  | "distributed"
  | "archived";

export type DistributionAssetType =
  | "tracked_link"
  | "message_template"
  | "launch_card"
  | "application_snippet"
  | "qr_code";

export interface ReadinessSnapshot {
  score: number;
  label: string;
  strengths: string[];
  gaps: string[];
  nextAction: string;
  capturedAt: Date;
}

export interface DistributionAsset {
  id: string;
  builderId: string;
  projectId: string;
  launchId?: string;
  campaignId?: string;
  type: DistributionAssetType;
  channel?: CampaignChannel;
  label: string;
  value: string;
  createdAt: Date;
}

export interface Launch {
  id: string;
  builderId: string;
  projectId: string;
  goal: LaunchGoal;
  status: LaunchStatus;
  artifactUrl?: string;
  shareAssets: DistributionAsset[];
  targetAudience: string[];
  readinessSnapshot?: ReadinessSnapshot;
  createdAt: Date;
  updatedAt: Date;
  launchedAt?: Date;
}

export interface Campaign {
  id: string;
  builderId: string;
  projectId: string;
  launchId: string;
  channel: CampaignChannel;
  target: string;
  trackingUrl: string;
  message: string;
  opens: number;
  clicks: number;
  replies: number;
  conversions: number;
  createdAt: Date;
  updatedAt: Date;
  sentAt?: Date;
}

export interface ResponseEvent {
  id: string;
  builderId: string;
  projectId?: string;
  launchId?: string;
  campaignId?: string;
  type: ResponseEventType;
  channel?: CampaignChannel;
  targetUrl?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

export interface ProjectUpdate {
  id: string;
  builderId: string;
  projectId: string;
  title: string;
  body: string;
  status: ProjectUpdateStatus;
  source: "manual" | "milestone" | "github" | "vouch" | "metric";
  readinessImpact?: string;
  distributionPrompt?: string;
  createdAt: Date;
  publishedAt?: Date;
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
  /** Previous score snapshot for delta calculation. */
  previousScores?: CachedScores;
  // Student identity — optional for legacy docs
  school?: string;
  major?: string;
  gradYear?: number;
  targetRoles?: string[];
  aiTools?: AITool[];
  availability?: Availability;
  /** IANA timezone used for scheduling and reminders. */
  timezone?: string;
  podId?: string;
  cohort?: string;
  currentWeek?: Week;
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
  /** Coach Agent preferences. */
  coach?: {
    enabled: boolean;
    nudgeFrequency: "weekly" | "biweekly" | "off";
    autoDraftMilestones: boolean;
    autoDraftPitch: boolean;
  };
  /** Builder-maintained availability, independent of cohort status. */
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
  /** Optional week label for legacy milestones. */
  week?: Week;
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

export type WorkEntrySource =
  | "github_commit"
  | "github_release"
  | "manual";

export interface WorkEntry {
  id: string;
  builderId: string;
  projectId?: string; // linked via repo URL → Project.githubRepoUrl match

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

  occurredAt: Date; // when work happened
  createdAt: Date; // when captured in our system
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
  };
  /**
   * Legacy SMS prefs. SMS sending is no longer wired (Twilio integration
   * deleted) but the field stays so existing outboundNotificationService
   * branches type-check; they are all unreachable for `channel: "sms"`
   * after the Twilio removal.
   */
  sms?: {
    enabled?: boolean;
    phoneNumber?: string;
    phoneVerified?: boolean;
    phoneVerifiedAt?: Date;
    driftNudge?: boolean;
    demoDayReminder?: boolean;
  };
  /** Legacy quiet-hours config. Unused after SMS removal. */
  quietHours?: {
    start?: string;
    end?: string;
    timezone?: string;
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

// ── Canvas Block IDs (legacy BMC) ───────────────────────────────────

/** @deprecated Legacy BMC canvas block identifiers */
export type CanvasBlockId =
  | "keyPartners"
  | "keyActivities"
  | "valuePropositions"
  | "customerRelationships"
  | "customerSegments"
  | "keyResources"
  | "channels"
  | "costStructure"
  | "revenueStreams";

/** @deprecated Legacy BMC canvas block data */
export interface CanvasBlockData {
  id: CanvasBlockId;
  title: string;
  description: string;
  /** Tailwind grid placement for the nine-block BMC grid. */
  layoutClassName: string;
}

/** @deprecated Legacy BMC canvas state */
export type CanvasState = Record<CanvasBlockId, string>;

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
