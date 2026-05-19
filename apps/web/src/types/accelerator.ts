// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR TYPES
// Open builder community with optional cohort membership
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

export type BuilderRole = "builder" | "pod-lead" | "admin";

export type BuilderMode = "solo" | "cohort" | "alumni";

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

// ── Weeks ───────────────────────────────────────────────────────────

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

// ── Application ─────────────────────────────────────────────────────

export interface DiagnosticAnswers {
  hasIdea: boolean;
  hasTalkedToUsers: boolean;
  hasProduct: boolean;
  hasUsers: boolean;
}

export interface Application {
  id: string;
  name: string;
  email: string;
  school?: string;
  buffaloConnection: "student" | "alumni" | "resident" | "remote";
  track: Track;
  whatToBuild: string;
  startupStatus?: string;
  whyBuffaloProjects: string;
  diagnostics: DiagnosticAnswers;
  heardAbout?: string;
  status: "pending" | "accepted" | "rejected";
  podId?: string;
  createdAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
}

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
    squareCatalogCategory?: string;
    instagramHandle?: string; // "@handle"
    substackUrl?: string;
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

export interface GBPReview {
  reviewId: string;
  reviewerName: string;
  starRating: number; // 1-5
  comment: string;
  createTime: string; // ISO
  hasReply: boolean;
}

export interface GBPStats {
  businessName: string;
  businessCategory: string; // e.g., "Bakery", "Restaurant"
  address?: string;
  phone?: string;
  websiteUrl?: string;
  averageRating: number; // 1-5 float
  totalReviews: number;
  recentReviews: GBPReview[]; // last 10
  // Performance metrics (from Performance API)
  performance: {
    websiteClicks: number;
    directionRequests: number;
    callClicks: number;
    searchImpressions: number;
    mapsImpressions: number;
    bookings: number;
    foodOrders: number;
    period: "last_30_days"; // always 30-day window
  };
  // Weekly engagement activity (parallel to GitHub's commitActivity)
  weeklyEngagement: number[]; // 12 weeks of total interactions
  syncedAt: string; // ISO
}

export interface LinkedInProfile {
  vanityHandle: string; // parsed from URL, e.g. "jacob-rhinehart"
  profileUrl: string; // full URL
  // From zip import (optional — only if user uploaded)
  importedData?: {
    headline?: string;
    positions: Array<{
      title: string;
      company: string;
      startDate?: string;
      endDate?: string;
      description?: string;
    }>;
    skills: string[];
    education: Array<{
      school: string;
      degree?: string;
      field?: string;
      startDate?: string;
      endDate?: string;
    }>;
    recommendations: Array<{
      recommenderName: string;
      text: string;
      relationship?: string;
    }>;
    importedAt: string; // ISO
  };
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

// ── Cached Scores ───────────────────────────────────────────────────

export interface CachedScores {
  standout: number;
  ai_fluency: number;
  operator: number;
  internship_readiness: number;
  founder_potential: number;
  cohort_readiness: number;
}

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
  // Student identity (W1) — optional for legacy docs, required at new-user onboarding
  school?: string;
  major?: string;
  gradYear?: number;
  targetRoles?: string[];
  aiTools?: AITool[];
  availability?: Availability;
  /** IANA timezone used for scheduling, reminders, and operator context. */
  timezone?: string;
  podId?: string;
  cohort?: string; // "spring-2026"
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
  cohortId?: string;
  cohortRole?: "builder" | "mentor";
  profileViews?: number;
  githubAccessToken?: string; // encrypted, server-only
  githubStats?: GitHubStats;
  /** Selected repo html_urls to sync (commits → work entries). Set via Integrations drawer. */
  githubSyncRepos?: string[];
  /** Whether GitHub sync should create work log entries automatically. */
  githubAutoLog?: boolean;
  // API key for MCP / external integrations
  apiKeyHash?: string; // SHA-256 hash, server-only
  hasApiKey?: boolean; // derived flag, safe for client
  // Google Business Profile integration
  gbpAccessToken?: string; // encrypted, server-only
  gbpRefreshToken?: string; // encrypted, server-only
  gbpLocationId?: string; // accounts/{id}/locations/{id}
  gbpStats?: GBPStats;
  // LinkedIn integration (beyond auth — profile enrichment)
  linkedinProfile?: LinkedInProfile;
  // ── v1 expansion: chapter affiliation, evidence track, coach prefs, alumni ──
  /** Which chapter this builder is affiliated with. Backfilled to 'buffalo-flagship' for legacy docs. */
  chapterId?: string;
  /** Evidence-source-aware track. Coexists with existing `track`. */
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";
  /** Coach Agent preferences. */
  coach?: {
    enabled: boolean;
    nudgeFrequency: "weekly" | "biweekly" | "off";
    autoDraftMilestones: boolean;
    autoDraftPitch: boolean;
  };
  /** Last Coach Agent run. Rate-limits future invocations. */
  coachLastRunAt?: Date;
  /** Cohort IDs this builder has graduated from. */
  alumniOf?: string[];
  /** Builder-maintained availability, independent of cohort status. */
  openTo?: Array<"hiring" | "collab" | "mentoring" | "feedback">;
  /** Cached standout score for decay detection. Updated by score-decay cron. */
  cachedStandoutScore?: number;
  /** Last time we notified this builder about score decay. Rate-limits notifications. */
  scoreDecayedAt?: Date;
  createdAt: Date;
  lastActiveAt: Date;
}

// ── Pod ─────────────────────────────────────────────────────────────

export interface Pod {
  id: string;
  name: string;
  leadUid: string | null;
  memberUids: string[];
  accountabilityPairs: [string, string][];
  cohortId: string;
  createdBy: string;
  createdAt: Date;
}

// ── Milestones (platform-level, project-linked) ────────────────────

export interface Comment {
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string | Date;
}

/**
 * Platform-level milestone — linked to a project, not a pod.
 * Stored at builders/{uid}/milestones/{id}.
 * Works for solo builders AND cohort members.
 * Feeds the journey section on /b/[handle].
 */
export interface Milestone {
  id: string;
  builderId: string;
  projectId?: string; // links to builders/{uid}/projects/{id}
  shipped: string;
  learned: string;
  next: string;
  evidenceLinks?: string[];
  comments: Comment[];
  // Cohort context (optional — only set for cohort members)
  cohortId?: string;
  podId?: string;
  week?: Week;
  // ── v1 expansion: source attribution, agent drafts, verifier ──
  /** Primary source that produced this milestone. */
  source?:
    | "manual"
    | "github"
    | "square"
    | "instagram"
    | "substack"
    | "gbp"
    | "linkedin"
    | "sms"
    | "email"
    | "agent-draft";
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
  /** True if this was drafted by a Coach Agent invocation. */
  agentDrafted?: boolean;
  /**
   * Published iff non-null. Only published milestones render on /b/[handle].
   * Invariant: append-only once set (except author un-publish / verifier admin).
   */
  publishedAt?: Date;
  /** Edit distance from original agent draft, 0 (accepted as-is) to 1.0 (fully rewritten). */
  editDiffPct?: number;
  /** Verifier agent confidence score for any numeric claim (v2). */
  verifierScore?: number;
  /** Verifier reason codes attached to this milestone (v2). */
  verifierFlags?: string[];
  createdAt: Date;
}

// ── Cohort (real entity, not a string) ─────────────────────────────

export type CohortStatus = "upcoming" | "active" | "completed";

export interface Cohort {
  id: string;
  chapterId: string;
  name: string; // "Spring 2026"
  slug: string; // "spring-2026" — URL-safe
  status: CohortStatus;
  startDate: Date;
  endDate: Date;
  weeks: number; // typically 5
  tracks: Track[];
  builderIds: string[]; // denormalized for queries
  podSize: number; // target pod size (default 4)
  description?: string;
  createdBy: string;
  createdAt: Date;
  publishedAt?: Date; // set when status → active
  closedAt?: Date; // set when status → completed
}

export interface CohortInvite {
  token: string;
  cohortId: string;
  chapterId: string;
  email: string;
  name?: string;
  expiresAt: Date;
  redeemed: boolean;
  redeemedBy?: string;
  redeemedAt?: Date;
  createdBy: string;
  createdAt: Date;
}

// ── Session (subcollection: cohorts/{id}/sessions/{id}) ────────────

export type SessionType =
  | "workshop"
  | "office-hours"
  | "demo-day"
  | "peer-review"
  | "kickoff";

export interface Session {
  id: string;
  cohortId: string;
  week: number;
  type: SessionType;
  title: string;
  description?: string;
  zoomLink: string;
  scheduledAt: Date;
  recordingUrl?: string; // added after session
  createdAt: Date;
}

// ── Resource ───────────────────────────────────────────────────────

export type ResourceType = "tool" | "template" | "reading" | "video";

export interface Resource {
  id: string;
  title: string;
  description?: string;
  type: ResourceType;
  url: string;
  tags: string[];
  cohortWeek?: number; // curated for a specific week
  public: boolean; // visible to everyone or cohort-only
  createdAt: Date;
}

// ── Opportunities ───────────────────────────────────────────────────

export interface Opportunity {
  id: string;
  title: string;
  description: string;
  organization: string;
  orgId?: string; // Links to organizations collection — auto-set for org members
  type:
    | "internship"
    | "job"
    | "grant"
    | "mentorship"
    | "event"
    | "resource"
    | "collaboration";
  tags: string[];
  deadline?: string;
  link: string;
  addedBy: string;
  active: boolean;
  featured?: boolean;
  source?: "seed" | "admin" | "community";
  status?: "pending" | "approved" | "rejected";
  flagCount?: number;
  flaggedBy?: string[];
  createdAt: Date;
}

// ── Opportunity Applications ────────────────────────────────────────

export interface OpportunityApplication {
  id: string;
  opportunityId: string;
  builderId: string;
  builderHandle: string;
  builderName: string;
  message?: string; // optional note from builder
  status: "pending" | "viewed" | "interested" | "passed";
  createdAt: Date;
  viewedAt?: Date;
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
  slug: string; // URL-safe identifier, e.g. "tech-buffalo"
  type?: OrgType;
  logoUrl?: string;
  websiteUrl?: string;
  contactEmail?: string;
  contactName?: string;
  linkedinUrl?: string; // Company LinkedIn page — instant credibility
  description?: string;
  howToWork?: string; // How builders/orgs can work together
  status?: OrgStatus; // undefined = active for legacy docs
  memberUids: string[]; // Firebase UIDs of people who can post as this org
  createdBy: string; // Admin who created it
  createdAt: Date;
}

// ── Work Entries ──────────────────────────────────────────────────

export type WorkEntrySource =
  | "github_commit"
  | "github_release"
  | "gbp_review"
  | "gbp_milestone"
  | "linkedin_import"
  | "linkedin_post"
  | "square_order"
  | "square_catalog"
  | "instagram_post"
  | "instagram_metric"
  | "substack_post"
  | "substack_subscriber"
  | "sms"
  | "email"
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

  gbpData?: {
    reviewId?: string;
    reviewerName?: string;
    starRating?: number;
    milestoneType?: "review_count" | "rating_change" | "performance";
    milestoneValue?: string; // e.g., "50 reviews", "4.8 stars"
  };

  linkedinData?: {
    postUrl?: string;
    importSource?: "zip" | "manual";
  };

  annotation?: string; // optional builder note
  title: string; // commit message, release name, or manual text
  visibility: "public" | "private";
  dateKey: string; // "2026-03-25" for render-time grouping

  occurredAt: Date; // when work happened
  createdAt: Date; // when captured in our system
}

// ── Week Prompts ────────────────────────────────────────────────────

// ── Extended Curriculum Data ──────────────────────────────────────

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

export interface WeekCurriculumEntry {
  title: string;
  description: string;
  topics: string[];
  deliverable: string;
  fresh?: string;
  building?: string;
}

export const WEEK_CURRICULUM: Record<
  Week,
  { builder: WeekCurriculumEntry; operator: WeekCurriculumEntry }
> = {
  1: {
    builder: {
      title: "Orientation + Problem Selection",
      description:
        "Distribution-first mindset. Pick a real problem after talking to real people.",
      topics: [
        "Distribution-first thinking",
        "Craft your 60-second pitch",
        "Run fast problem interviews",
        "Choose one focused ICP",
      ],
      deliverable: "Validated problem statement + 60-second pitch video",
      fresh:
        "Start with 3-5 problem areas and narrow to one based on user conversations.",
      building:
        "Refine your current product narrative around the clearest pain point.",
    },
    operator: {
      title: "Orientation + Operator Toolkit",
      description:
        "Understand modern operator workflows and set up your personal stack.",
      topics: [
        "Operator workflows in 2026",
        "Career positioning for operators",
        "Tool stack setup",
        "Pick your portfolio direction",
      ],
      deliverable:
        "Personal toolkit audit + scoped portfolio project direction",
    },
  },
  2: {
    builder: {
      title: "Build Sprint",
      description: "Ship the smallest useful MVP with fast, practical tooling.",
      topics: [
        "MVP scoping: smallest thing that works",
        "Fast build stack: Cursor, Replit, v0",
        "Build + deploy in one sprint",
        "Instrument basic analytics",
      ],
      deliverable: "Live MVP with a shareable URL",
      fresh: "Build one user flow end-to-end and get it live quickly.",
      building:
        "Ship the most requested feature or rebuild a broken core flow with modern tooling.",
    },
    operator: {
      title: "Vibe Coding + Agent Workflows",
      description:
        "Build your first real tool and automate one meaningful workflow.",
      topics: [
        "Cursor / Replit / Lovable",
        "Prompt-to-product workflow",
        "Agent-assisted task automation",
        "Deploy and share",
      ],
      deliverable: "Working tool + one automation that saves real time",
    },
  },
  3: {
    builder: {
      title: "Distribution + First Users",
      description: "Pick one channel and get your first real users manually.",
      topics: [
        "Choose one primary distribution channel",
        "Manual outreach and DTDTS",
        "GEO basics",
        "Simple user tracking in a CRM",
      ],
      deliverable:
        "First 10 real users (not friends/family) using your product",
      fresh:
        "Meet users where they already are and bring in your first 10 one-by-one.",
      building:
        "Re-activate dormant users, tighten onboarding, and convert warm leads.",
    },
    operator: {
      title: "Automation + GEO + Analysis",
      description:
        "Connect tools, improve visibility, and run stronger strategic analysis.",
      topics: [
        "n8n, Zapier, and Make",
        "API-based no-code automation",
        "GEO fundamentals",
        "Research and synthesis workflows",
      ],
      deliverable:
        "Multi-step workflow + GEO optimization brief for your project",
    },
  },
  4: {
    builder: {
      title: "Iterate + Growth Systems",
      description:
        "Use feedback and data to improve retention and set up repeatable growth.",
      topics: [
        "Feedback loops that actually work",
        "Metrics that matter (activation, retention)",
        "Pivot-or-persevere decisions",
        "Automation for repeatable growth",
      ],
      deliverable: "Updated product + clear growth readout and next-step plan",
      fresh:
        "Prioritize retention signals over vanity metrics and iterate quickly.",
      building:
        "Double down on what is working, cut what is not, and systematize repeatable plays.",
    },
    operator: {
      title: "Portfolio Build Sprint",
      description:
        "Execute your capstone sprint and get your portfolio project production-ready.",
      topics: [
        "Focused build sprint",
        "Pod standups and unblock loops",
        "Debugging with copilots",
        "Polish and publish",
      ],
      deliverable: "Deployed, functional portfolio project",
    },
  },
  5: {
    builder: {
      title: "Demo Day Prep + Demo Day",
      description:
        "Craft the story, rehearse the pitch, and present what you built.",
      topics: [
        "Pitch structure and storytelling",
        "Show traction and learning",
        "Rehearsal with pod feedback",
        "Live product demo",
      ],
      deliverable: "Demo Day presentation + published project showcase",
      fresh:
        "Lean into your transformation from idea to working product in 5 weeks.",
      building:
        "Lead with traction, user evidence, and the strongest next milestone.",
    },
    operator: {
      title: "Storytelling + Portfolio Showcase",
      description: "Turn your work into a narrative and present it clearly.",
      topics: [
        "Demo storytelling",
        "Video walkthrough + written case study",
        "Presentation rehearsal",
        "Live showcase + feedback",
      ],
      deliverable: "Portfolio showcase presentation + case study package",
    },
  },
};

// ── Week Prompts (compact form for backward compat) ──────────────

export const WEEK_PROMPTS: Record<
  Week,
  {
    builder: { title: string; prompt: string; deliverable: string };
    operator: { title: string; prompt: string; deliverable: string };
  }
> = {
  1: {
    builder: {
      title: "Orientation + Problem Selection",
      prompt:
        "Pick a real problem after talking to real people. Distribution-first mindset.",
      deliverable: "Validated problem statement + 60-second pitch video",
    },
    operator: {
      title: "Orientation + Operator Toolkit",
      prompt:
        "Understand modern operator workflows and set up your personal stack.",
      deliverable:
        "Personal toolkit audit + scoped portfolio project direction",
    },
  },
  2: {
    builder: {
      title: "Build Sprint",
      prompt: "Ship the smallest useful MVP with fast, practical tooling.",
      deliverable: "Live MVP with a shareable URL",
    },
    operator: {
      title: "Vibe Coding + Agent Workflows",
      prompt:
        "Build your first real tool and automate one meaningful workflow.",
      deliverable: "Working tool + one automation that saves real time",
    },
  },
  3: {
    builder: {
      title: "Distribution + First Users",
      prompt: "Pick one channel and get your first real users manually.",
      deliverable:
        "First 10 real users (not friends/family) using your product",
    },
    operator: {
      title: "Automation + GEO + Analysis",
      prompt:
        "Connect tools, improve visibility, and run stronger strategic analysis.",
      deliverable:
        "Multi-step workflow + GEO optimization brief for your project",
    },
  },
  4: {
    builder: {
      title: "Iterate + Growth Systems",
      prompt:
        "Use feedback and data to improve retention and set up repeatable growth.",
      deliverable: "Updated product + clear growth readout and next-step plan",
    },
    operator: {
      title: "Portfolio Build Sprint",
      prompt:
        "Execute your capstone sprint and get your portfolio project production-ready.",
      deliverable: "Deployed, functional portfolio project",
    },
  },
  5: {
    builder: {
      title: "Demo Day Prep + Demo Day",
      prompt:
        "Craft the story, rehearse the pitch, and present what you built.",
      deliverable: "Demo Day presentation + published project showcase",
    },
    operator: {
      title: "Storytelling + Portfolio Showcase",
      prompt: "Turn your work into a narrative and present it clearly.",
      deliverable: "Portfolio showcase presentation + case study package",
    },
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// V1 EXPANSION — CHAPTER / SPONSOR / EVIDENCE / AGENTS / PARTNERS
// Per docs/specs/backend/01-data-model.md
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ── Chapter (top-level: chapters/{chapterId}) ────────────────────────

export type ChapterStatus = "active" | "paused" | "archived";

export type ChapterCertification = "buffalo-certified" | "chapter-unverified";

export interface Chapter {
  id: string; // e.g. 'buffalo-flagship', 'pittsburgh-001'
  name: string;
  city: string;
  region?: string;
  website?: string;
  logoUrl?: string;
  organizerUids: string[];
  isFlagship: boolean;
  certification: ChapterCertification;
  certificationLastEvaluatedAt?: Date;
  /** Parent chapter ID if this was forked. */
  forkedFrom?: string;
  /** Curriculum playbook version this chapter runs. */
  playbookVersion: string;
  startedAt: Date;
  status: ChapterStatus;
  /** Denormalized, refreshed nightly. */
  stats?: {
    activeCohortId?: string;
    totalBuilders: number;
    totalAlumni: number;
    lastCohortShipRate?: number;
  };
}

// ── Sponsor (subcollection: chapters/{chapterId}/sponsors/{id}) ──────

export type SponsorStage =
  | "prospect"
  | "meeting"
  | "committed"
  | "paid"
  | "declined";

export type SponsorTier = "bronze" | "silver" | "gold" | "custom";

export interface Sponsor {
  id: string;
  chapterId: string;
  /** Optional — sponsors can sponsor a chapter or a specific cohort. */
  cohortId?: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  stage: SponsorStage;
  tier?: SponsorTier;
  /** USD cents. */
  amount: number;
  amountCurrency: "USD";
  demoDayAccess: boolean;
  recruitingAccess: boolean;
  logoUrl?: string;
  websiteUrl?: string;
  notes?: string;
  lastTouch?: Date;
  /** Organizer UID. */
  lastTouchBy?: string;
  committedAt?: Date;
  paidAt?: Date;
  invoiceUrl?: string;
  createdAt: Date;
  createdBy: string;
}

// ── EvidenceSource (subcollection: builders/{uid}/evidenceSources/{id}) ──

export type EvidenceProvider =
  | "github"
  | "square"
  | "instagram"
  | "substack"
  | "gbp"
  | "stripe"
  | "shopify"
  | "linkedin";

export type EvidenceSourceStatus =
  | "connected"
  | "stale"
  | "disconnected"
  | "error";

export interface EvidenceSource {
  id: string; // provider name
  builderId: string;
  provider: EvidenceProvider;
  status: EvidenceSourceStatus;
  externalId: string;
  externalHandle?: string;
  /** Encrypted via src/lib/tokenEncryption. Never returned to client. */
  encryptedAccessToken?: string;
  encryptedRefreshToken?: string;
  tokenExpiresAt?: Date;
  scopes?: string[];
  webhookId?: string;
  lastSyncedAt?: Date;
  lastSyncError?: string;
  syncCount: number;
  connectedAt: Date;
  disconnectedAt?: Date;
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

export type MetricSource =
  | "square"
  | "instagram"
  | "substack"
  | "gbp"
  | "stripe"
  | "manual"
  | "shopify";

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

// ── AgentAction (top-level: agentActions/{id}) ───────────────────────

export type AgentType = "coach" | "operator" | "verifier" | "matcher";

export type AgentActionOutcome =
  | "published"
  | "edited"
  | "rejected"
  | "sent"
  | "failed";

export interface AgentActionCost {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens?: number;
  /** USD, computed at invocation time. */
  usd: number;
  /** e.g. 'claude-sonnet-4-6', 'claude-haiku-4-5-20251001'. */
  model: string;
}

export interface AgentAction {
  id: string;
  agentType: AgentType;
  /** User UID if manually triggered. */
  invokedBy?: string;
  invokedFor: {
    builderId?: string;
    cohortId?: string;
    chapterId?: string;
    partnerId?: string;
  };
  /** e.g. 'draftMilestone', 'proposePodAssignment'. */
  action: string;
  /** Redacted if sensitive. */
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  /** null = no approval needed; true = approved; false = rejected. */
  approved: boolean | null;
  approvedBy?: string;
  approvedAt?: Date;
  outcome?: AgentActionOutcome;
  editDiffPct?: number;
  cost: AgentActionCost;
  latencyMs: number;
  createdAt: Date;
}

// ── EmployerMatch (top-level: employerMatches/{id}) ──────────────────

export type EmployerMatchStatus =
  | "proposed"
  | "approved"
  | "sent"
  | "responded"
  | "meeting-booked"
  | "hired"
  | "declined"
  | "expired";

export type RecruitingFeeStatus = "unbilled" | "invoiced" | "paid";

export interface EmployerMatch {
  id: string;
  builderId: string;
  /** organizations/{id} for the employer. */
  partnerId: string;
  jobPostingTitle?: string;
  jobPostingUrl?: string;
  /** 0-1 from matcher agent. */
  score: number;
  reasoning: string;
  status: EmployerMatchStatus;
  /** Agent-drafted, organizer-edited. */
  draftIntroEmail?: string;
  /** Organizer UID. */
  approvedBy?: string;
  approvedAt?: Date;
  sentAt?: Date;
  respondedAt?: Date;
  hiredAt?: Date;
  /** USD cents if hired. */
  recruitingFeeOwed?: number;
  recruitingFeeStatus?: RecruitingFeeStatus;
  createdAt: Date;
}

// ── PartnerAgreement (top-level: partnerAgreements/{id}) ─────────────

export type PartnerAgreementType =
  | "university-partnership"
  | "employer-recruiting"
  | "sponsor";

export type PartnerAgreementStage = "draft" | "signed" | "active" | "ended";

export interface PartnerAgreement {
  id: string;
  chapterId: string;
  /** organizations/{id}. */
  partnerId: string;
  type: PartnerAgreementType;
  stage: PartnerAgreementStage;
  termStart?: Date;
  termEnd?: Date;
  /** Markdown. */
  terms?: string;
  signedBy?: string;
  signedAt?: Date;
  /** Organizer UID. */
  signedByChapter?: string;
  signedByChapterAt?: Date;
  // Denormalized for list views.
  partnerName?: string;
  chapterName?: string;
  createdAt: Date;
}

// ── WebhookDelivery (top-level: webhookDeliveries/{id}) ──────────────

export type WebhookProvider =
  | "github"
  | "square"
  | "instagram"
  | "substack"
  | "twilio"
  | "resend-inbound";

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

// ── VerifierFlag (top-level: verifierFlags/{id}) ─────────────────────

export type VerifierTargetType = "vouch" | "milestone" | "metric";

export type VerifierSeverity = "info" | "warn" | "block";

export type VerifierFlagStatus =
  | "open"
  | "reviewed-ok"
  | "reviewed-removed"
  | "dismissed";

export interface VerifierFlag {
  id: string;
  targetType: VerifierTargetType;
  targetId: string;
  /** Whose content this is about. */
  builderId: string;
  /** Organizer jurisdiction for review. */
  chapterId: string;
  agentActionId: string;
  severity: VerifierSeverity;
  /** Structured reason codes. */
  reasons: string[];
  reasonNotes?: string;
  status: VerifierFlagStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  createdAt: Date;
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

// ── NotificationPreference (subcollection: builders/{uid}/notificationPrefs/default) ──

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
    /** Cohort session reminders. */
    sessionReminders?: boolean;
    /** Opportunity match alerts. */
    opportunityMatches?: boolean;
    /** Marketing / product updates. */
    marketing?: boolean;
  };
  sms: {
    enabled: boolean;
    /** E.164. */
    phoneNumber?: string;
    phoneVerified: boolean;
    phoneVerifiedAt?: Date;
    driftNudge: boolean;
    demoDayReminder: boolean;
  };
  quietHours?: {
    /** Local "HH:mm". */
    start: string;
    end: string;
    /** IANA tz. */
    timezone: string;
  };
  updatedAt: Date;
}

// ── InboundMessage (top-level: inboundMessages/{id}) ─────────────────

export type InboundChannel = "sms" | "email";

export type InboundProcessedStatus =
  | "created-milestone"
  | "skipped-no-match"
  | "skipped-duplicate"
  | "failed";

export interface InboundAttachment {
  storagePath: string;
  mimeType: string;
  bytes: number;
  originalName?: string;
}

export interface InboundMessage {
  id: string;
  channel: InboundChannel;
  /** E.164 phone or email address. */
  from: string;
  /** Resolved via phone/email lookup. */
  matchedBuilderId?: string;
  /** Email only. */
  subject?: string;
  body: string;
  attachments?: InboundAttachment[];
  providerEventId: string;
  receivedAt: Date;
  processedAt?: Date;
  processedStatus?: InboundProcessedStatus;
  createdMilestoneId?: string;
  processError?: string;
}

// ── DemoDayConfig (subcollection doc: cohorts/{id}/demoDay/config) ───

export interface DemoDayConfig {
  cohortId: string;
  scheduledAt?: Date;
  venue?: string;
  streamUrl?: string;
  partnerRsvpList?: Array<{
    partnerId: string;
    partnerName: string;
    rsvpStatus: "invited" | "attending" | "declined";
    seats: number;
  }>;
  builderOrder?: string[];
  updatedAt: Date;
}

// ── Messaging ─────────────────────────────────────────────────────────

export interface Conversation {
  id: string;
  participantIds: string[];
  lastMessage?: {
    text: string;
    senderId: string;
    senderName: string;
    createdAt: string;
  };
  unreadCounts: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string;
  text: string;
  createdAt: string;
  readBy: string[];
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
// LEGACY / AUTH TYPES — migrated from index.ts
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
  subscriptionTier?: "free" | "student" | "professional" | "institutional";
  subscriptionStatus?: "active" | "past_due" | "canceled" | "trialing";
  trialEndsAt?: string;
}
