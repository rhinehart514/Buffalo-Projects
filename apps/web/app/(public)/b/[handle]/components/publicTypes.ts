import type {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";
import type { GitHubStats, WorkEntry } from "@/types/domain";

export type PublicBuilder = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;

export type PublicProject = Awaited<
  ReturnType<typeof getBuilderProjects>
>[number];

export type PublicVouch = Awaited<
  ReturnType<typeof getVouchesForBuilder>
>[number];

/**
 * The deliberately public subset of a builder sent to a client component.
 * Keep this separate from the storage/domain shape: adding a field to Builder
 * must never silently add it to the public record's RSC props.
 */
export interface PublicBuilderClient {
  name: string;
  handle: string;
  track: PublicBuilder["track"];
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
  /** Public evidence-oriented track label shown beside the builder name. */
  evidenceTrack?: PublicBuilder["evidenceTrack"];
  /** Public GitHub ship signal, already scoped to visible projects. */
  githubUsername?: string;
  githubStats?: PublicGitHubStats;
}

/** Public GitHub data used by the profile's ship-signal UI. */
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

/**
 * The deliberately public subset of a project sent to a client component.
 * Identifiers for the storage owner, collaborators, sharing, matching, and
 * application workflows are intentionally absent.
 */
export interface PublicProjectClient {
  id: string;
  slug?: string;
  title: string;
  description: string;
  privacy: PublicProject["privacy"];
  primarySkills?: string[];
  currentAsk?: string;
  proofStatements?: string[];
  projectUrl?: string;
  githubRepoUrl?: string;
  projectUrlStatus?: PublicProject["projectUrlStatus"];
  coverImageUrl?: string;
  metricLabel?: string;
  metricValue?: string;
  evidenceBindings?: {
    githubRepo?: string;
    customUrls?: string[];
  };
  order: number;
  curation?: PublicProject["curation"];
  lastActiveAt?: string;
}

/** A public work entry; ownership, ingestion, and contribution metadata stay server-side. */
export interface PublicWorkEntryClient {
  id: string;
  projectId?: string;
  source: WorkEntry["source"];
  title: string;
  annotation?: string;
  occurredAt: string;
}

/** A public vouch; the builder UID and redemption token are never client data. */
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
}

/** Public GitHub activity narrowed to the selected project's repository. */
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
