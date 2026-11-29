import type { ProjectCuration } from "@buffalo/schema";
import type { WorkEntry } from "@buffalo/schema";

import type { GitHubStats, Track } from "@/domain/builderContract";
import type { PublicAsk } from "@/projectAsks/core";
import type { ProductStage } from "@/projectImport/productState";

/** Visibility states allowed to cross the public Builder projection boundary. */
export type PublicProjectVisibility = "public" | "link";

export interface PublicBuilderClient {
  name: string;
  handle: string;
  track: Track;
  tags: string[];
  oneLiner?: string;
  bio?: string;
  avatarUrl?: string;
  projectUrl?: string;
  lastActiveAt?: string;
  socialLinks?: {
    twitter?: string;
    linkedin?: string;
    github?: string;
    website?: string;
  };
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";
  githubUsername?: string;
  githubStats?: PublicGitHubStats;
  linkedinProfile?: { profileUrl: string };
}

export type PublicGitHubStats = Pick<
  GitHubStats,
  | "commitActivity"
  | "languages"
  | "totalStars"
  | "totalForks"
  | "repoCount"
  | "topRepos"
  | "recentCommits"
  | "releases"
  | "syncedAt"
>;

export interface PublicProjectClient {
  id: string;
  slug?: string;
  title: string;
  description: string;
  privacy: PublicProjectVisibility;
  primarySkills?: string[];
  /** The owner's approved asks on this Project, open or ended. Public Projects only. */
  asks?: PublicAsk[];
  proofStatements?: string[];
  projectUrl?: string;
  githubRepoUrl?: string;
  projectUrlStatus?: "live" | "down" | "unknown";
  coverImageUrl?: string;
  metricLabel?: string;
  metricValue?: string;
  evidenceBindings?: {
    githubRepo?: string;
    customUrls?: string[];
  };
  order: number;
  curation?: ProjectCuration;
  lastActiveAt?: string;
  /** The Grid's Stage for the repository this Project names, when public. */
  stage?: ProductStage;
  /** "Live", "Building · quiet". */
  stageWords?: string;
  stageQuiet?: boolean;
  category?: string;
}

export interface PublicWorkEntryClient {
  id: string;
  projectId?: string;
  source: WorkEntry["source"];
  title: string;
  annotation?: string;
  narrative?: WorkEntry["narrative"];
  metric?: WorkEntry["metric"];
  githubData?: WorkEntry["githubData"];
  occurredAt: string;
  createdAt?: string;
}

export interface PublicVouchClient {
  id: string;
  projectId?: string;
  authorName: string | null;
  authorRole: string | null;
  relationship?: string | null;
  text: string | null;
  contribution?: string | null;
  outcome?: string | null;
  completedAt: string | null;
  /** Set only on the owner's own read, which includes what was hidden. */
  hiddenBy?: "owner" | "moderation" | undefined;
}

export interface PublicGitHubActivity {
  commits: Array<{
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
  language: string | null;
}
