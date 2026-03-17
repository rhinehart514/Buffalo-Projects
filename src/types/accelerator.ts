// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR TYPES
// 5-week cohort model with weekly milestones and opportunities
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ── Tracks ──────────────────────────────────────────────────────────

export type Track = "builder" | "operator";

export type BuilderRole = "builder" | "pod-lead" | "admin";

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

// ── Builder ─────────────────────────────────────────────────────────

export interface Builder {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: Track;
  role: BuilderRole;
  podId: string;
  cohort: string; // "spring-2026"
  currentWeek: Week;
  tags: string[];
  workspaceCode?: string;
  projectTitle: string;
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
  profilePublic: boolean;
  createdAt: Date;
  lastActiveAt: Date;
}

// ── Pod ─────────────────────────────────────────────────────────────

export interface Pod {
  id: string;
  name: string;
  leadId: string;
  memberIds: string[];
  cohort: string;
  createdAt: Date;
}

// ── Weekly Milestones ───────────────────────────────────────────────

export interface Comment {
  authorId: string;
  authorName: string;
  text: string;
  createdAt: Date;
}

export interface WeeklyMilestone {
  id: string; // `${builderId}_week${week}`
  builderId: string;
  podId: string;
  week: Week;
  shipped: string;
  learned: string;
  next: string;
  evidenceLinks?: string[];
  comments: Comment[];
  submittedAt: Date;
}

// ── Opportunities ───────────────────────────────────────────────────

export interface Opportunity {
  id: string;
  title: string;
  description: string;
  organization: string;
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
  createdAt: Date;
}

// ── Week Prompts ────────────────────────────────────────────────────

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
      prompt:
        "Ship the smallest useful MVP with fast, practical tooling.",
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
      prompt:
        "Pick one channel and get your first real users manually.",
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
      deliverable:
        "Demo Day presentation + published project showcase",
    },
    operator: {
      title: "Storytelling + Portfolio Showcase",
      prompt:
        "Turn your work into a narrative and present it clearly.",
      deliverable:
        "Portfolio showcase presentation + case study package",
    },
  },
};
