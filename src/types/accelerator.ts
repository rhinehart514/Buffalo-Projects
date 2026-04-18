// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR TYPES
// Open builder community with optional cohort membership
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ── Privacy ─────────────────────────────────────────────────────────

export type ProjectPrivacy = "private" | "link" | "public" | "encrypted";

// ── Tracks ──────────────────────────────────────────────────────────

export type Track = "builder" | "creator" | "explorer" | "operator";

export type BuilderRole = "builder" | "pod-lead" | "admin";

export type BuilderMode = "solo" | "cohort" | "alumni";

// ── Weeks ───────────────────────────────────────────────────────────

export type Week = 1 | 2 | 3 | 4 | 5;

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
  title: string;
  description: string;
  privacy: ProjectPrivacy;
  shareToken?: string; // nanoid(21) for link-sharing
  projectUrl?: string;
  githubRepoUrl?: string;
  projectUrlStatus?: "live" | "down" | "unknown";
  coverImageUrl?: string;
  metricLabel?: string;
  metricValue?: string;
  order: number;
  createdAt: Date;
  lastActiveAt: Date;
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

export interface Builder {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: Track;
  role: BuilderRole;
  mode: BuilderMode;
  // Student identity (W1) — optional for legacy docs, required at new-user onboarding
  school?: string;
  major?: string;
  gradYear?: number;
  targetRoles?: string[];
  aiTools?: AITool[];
  availability?: Availability;
  podId?: string;
  cohort?: string; // "spring-2026"
  currentWeek?: Week;
  status?: "active" | "completed";
  tags: string[];
  seekingTypes?: string[];
  /** @deprecated Use projects subcollection instead */
  projectTitle: string;
  /** @deprecated Use projects subcollection instead */
  projectDescription: string;
  projectUrl?: string;
  avatarUrl?: string;
  bio?: string;
  socialLinks?: {
    twitter?: string;
    linkedin?: string;
    github?: string;
    website?: string;
  };
  /** @deprecated Use privacy: ProjectPrivacy instead */
  profilePublic: boolean;
  privacy: ProjectPrivacy;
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
  createdAt: Date;
  lastActiveAt: Date;
}

// ── Pod ─────────────────────────────────────────────────────────────

export interface Pod {
  id: string;
  name: string;
  leadId: string;
  memberIds: string[];
  cohortId: string;
  /** @deprecated Use cohortId — kept for backward compat with existing docs */
  cohort?: string;
  createdAt: Date;
}

// ── Milestones (platform-level, project-linked) ────────────────────

export interface Comment {
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string | Date;
}

/** @deprecated Use Milestone instead — pod-linked milestones are being phased out */
export interface WeeklyMilestone {
  id: string; // `${builderId}_week${week}`
  builderId: string;
  podId?: string;
  week: Week;
  shipped: string;
  learned: string;
  next: string;
  evidenceLinks?: string[];
  photos?: string[];
  comments: Comment[];
  submittedAt: Date;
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
  createdAt: Date;
}

// ── Cohort (real entity, not a string) ─────────────────────────────

export type CohortStatus = "upcoming" | "active" | "completed";

export interface Cohort {
  id: string;
  name: string; // "Spring 2026"
  slug: string; // "spring-2026" — URL-safe
  status: CohortStatus;
  startDate: Date;
  endDate: Date;
  weeks: number; // typically 5
  tracks: Track[];
  description?: string;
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
  token: string;
  authorName: string | null;
  authorRole: string | null;
  text: string | null;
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
      deliverable:
        "Updated product + clear growth dashboard and next-step plan",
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
        "Lead with traction, user proof, and the strongest next milestone.",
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
      deliverable:
        "Updated product + clear growth dashboard and next-step plan",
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
