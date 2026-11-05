import type { ProjectCategory } from "@buffalo/schema";

// ─── Types ───────────────────────────────────────────────────────────

export type ArtifactType =
  | "github"
  | "devpost"
  | "notion"
  | "social"
  | "url"
  | "text"
  | "image";

export interface GitHubMetadata {
  owner: string;
  repo: string;
  stars: number;
  forks: number;
  language: string | null;
  topics: string[];
  defaultBranch: string;
  isPrivate: boolean;
  pushedAt: string | null;
}

export interface ParsedArtifact {
  type: ArtifactType;
  title: string;
  description: string;
  imageUrl?: string;
  sourceUrl?: string;
  metadata?: GitHubMetadata;
  category?: ProjectCategory;
  coverImageUrl?: string;
  evidenceLinks?: string[];
  /**
   * False when we couldn't read a real title/description from the link and fell
   * back to a URL-derived label. Consumers should nudge the builder to fill in
   * a name instead of silently accepting it. Undefined = treat as enriched.
   */
  enriched?: boolean;
}

// ─── Type Detection ──────────────────────────────────────────────────
