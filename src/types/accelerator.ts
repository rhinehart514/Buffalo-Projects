// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR TYPES
// Core types for the builder accelerator platform
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ── Tracks ──────────────────────────────────────────────────────────

export type Track = "builder" | "operator";

export type BuilderRole = "builder" | "pod-lead" | "admin";

// ── Stages ──────────────────────────────────────────────────────────

export type Stage =
  | "problem"
  | "build"
  | "first-users"
  | "find-lane"
  | "distribute"
  | "launch"
  | "pitch"
  | "demo-day";

export const STAGE_ORDER: Stage[] = [
  "problem",
  "build",
  "first-users",
  "find-lane",
  "distribute",
  "launch",
  "pitch",
  "demo-day",
];

export const STAGE_META: Record<
  Stage,
  { label: string; week: string; description: string }
> = {
  problem: {
    label: "Problem + Audience",
    week: "Weeks 0–1",
    description: "Define the problem and talk to 15+ real humans",
  },
  build: {
    label: "Build",
    week: "Weeks 2–3",
    description: "Ship a working thing a stranger can use",
  },
  "first-users": {
    label: "First Users",
    week: "Week 4",
    description: "Get 5–10 real users through direct outreach",
  },
  "find-lane": {
    label: "Find Your Lane",
    week: "Week 5",
    description:
      "Identify your growth channel and write your distribution plan",
  },
  distribute: {
    label: "Distribute",
    week: "Weeks 6–7",
    description: "Execute your distribution strategy with real numbers",
  },
  launch: {
    label: "Launch",
    week: "Week 8",
    description: "Coordinated launch on one platform",
  },
  pitch: {
    label: "Pitch Prep",
    week: "Week 9",
    description: "Build your Demo Day pitch and practice with your pod",
  },
  "demo-day": {
    label: "Demo Day",
    week: "Week 10",
    description: "Ship or don't show",
  },
};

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
  currentStage: Stage;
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

// ── Stage Progress ──────────────────────────────────────────────────

export interface Quest {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  artifactUrl?: string;
  notes?: string;
  completedAt?: Date;
}

export interface StageProgress {
  id: string; // `${builderId}_${stage}`
  builderId: string;
  stage: Stage;
  status: "locked" | "active" | "complete";
  quests: Quest[];
  startedAt?: Date;
  completedAt?: Date;
  approvedBy?: string; // pod lead uid
}

// ── Submissions ─────────────────────────────────────────────────────

export interface Comment {
  authorId: string;
  authorName: string;
  text: string;
  createdAt: Date;
}

export interface Submission {
  id: string;
  builderId: string;
  podId: string;
  stage: Stage;
  week: number;
  title: string;
  type: "artifact" | "link" | "note" | "file";
  content: string;
  url?: string;
  fileUrl?: string;
  comments: Comment[];
  createdAt: Date;
}

// ── Distribution ────────────────────────────────────────────────────

export type TargetStatus =
  | "identified"
  | "drafted"
  | "sent"
  | "replied"
  | "converted"
  | "dead";

export interface DistributionTarget {
  id: string;
  name: string;
  channel: string; // "reddit" | "twitter" | "email" | "linkedin" | "discord" | "other"
  platform?: string; // specific subreddit, group name, etc.
  status: TargetStatus;
  message?: string;
  sentAt?: Date;
  repliedAt?: Date;
  convertedAt?: Date;
  notes?: string;
}

export interface ContentPiece {
  id: string;
  platform: string; // "twitter" | "linkedin" | "reddit" | "blog" | "other"
  content: string;
  postedAt?: Date;
  url?: string;
  engagement?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
  };
}

export interface DistributionData {
  builderId: string;
  lane?: "virality" | "content" | "outreach";
  strategy?: string; // free text description of their plan
  targets: DistributionTarget[];
  contentPieces: ContentPiece[];
  metrics: {
    totalTargets: number;
    sent: number;
    replied: number;
    converted: number;
    contentPublished: number;
    totalEngagement: number;
  };
}

// ── Quests per Stage ────────────────────────────────────────────────

export const STAGE_QUESTS: Record<
  Stage,
  Omit<Quest, "completed" | "completedAt" | "artifactUrl" | "notes">[]
> = {
  problem: [
    {
      id: "problem-brief",
      title: "Write your project brief",
      description: "One page: What's the problem? Who has it? Why you?",
    },
    {
      id: "problem-competitors",
      title: "Find 3 competitors",
      description:
        "Research who else is trying to solve this. Why do they fail?",
    },
    {
      id: "problem-conversations",
      title: "Talk to 15 real humans",
      description:
        "Not friends. Real stakeholders who have the problem. Document every conversation.",
    },
    {
      id: "problem-decision",
      title: "Kill, pivot, or commit",
      description:
        "Based on your conversations: is this real? Write your decision with reasoning.",
    },
  ],
  build: [
    {
      id: "build-toy",
      title: "Ship a toy version",
      description:
        "A URL, prototype, demo video — anything a stranger can interact with.",
    },
    {
      id: "build-log",
      title: "Write your build log",
      description:
        "What you built, what AI built, what you learned. Be honest about the split.",
    },
  ],
  "first-users": [
    {
      id: "first-users-get",
      title: "Get 5+ real users",
      description:
        "People who aren't your friends using your thing unsupervised.",
    },
    {
      id: "first-users-feedback",
      title: "Document user feedback",
      description:
        "What surprised you? What assumption died? What do users actually do vs what you expected?",
    },
    {
      id: "first-users-v2",
      title: "Ship v2",
      description: "Iterate based on feedback. Show the changelog.",
    },
  ],
  "find-lane": [
    {
      id: "lane-identify",
      title: "Identify your growth lane",
      description:
        "Virality, Content, or Outreach? Use the framework. Pick ONE.",
    },
    {
      id: "lane-research",
      title: "Talk to 5 people who've grown something similar",
      description: "How did they get their first users? What channel worked?",
    },
    {
      id: "lane-plan",
      title: "Write your distribution plan",
      description:
        "One lane, one channel, first 50 specific targets. Names, not categories.",
    },
  ],
  distribute: [
    {
      id: "distribute-list",
      title: "Build your target list",
      description:
        "50 specific people or communities. Real names, real handles.",
    },
    {
      id: "distribute-outreach",
      title: "Send 50 personalized messages",
      description:
        "Not spam. Genuine asks for feedback, personalized per target.",
    },
    {
      id: "distribute-content",
      title: "Publish 3 pieces of content",
      description:
        "Building in public. Share what you're making and what you're learning.",
    },
    {
      id: "distribute-measure",
      title: "Measure and report",
      description:
        "Messages sent, responses, conversions, content engagement. Real numbers.",
    },
  ],
  launch: [
    {
      id: "launch-pick",
      title: "Pick your launch platform",
      description:
        "Product Hunt, Reddit, Hacker News, Twitter, campus — pick ONE.",
    },
    {
      id: "launch-prep",
      title: "Prep your launch assets",
      description:
        "Landing page polished, messaging refined, support coordinated.",
    },
    {
      id: "launch-execute",
      title: "Launch",
      description: "Execute. Respond to every comment. Track results.",
    },
  ],
  pitch: [
    {
      id: "pitch-draft",
      title: "Write your pitch",
      description:
        "5 minutes max. Problem → Solution → Traction → Distribution → Ask.",
    },
    {
      id: "pitch-practice",
      title: "Practice with your pod",
      description: "Get destroyed. Rebuild. Practice again.",
    },
  ],
  "demo-day": [
    {
      id: "demo-publish",
      title: "Publish your project",
      description: "Project page live on Buffalo Projects. Shareable link.",
    },
    {
      id: "demo-present",
      title: "Present at Demo Day",
      description: "5 minutes. Real stage. Real audience. Ship or don't show.",
    },
  ],
};
