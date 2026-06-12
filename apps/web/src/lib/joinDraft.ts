import type { ParsedArtifact } from "@/services/artifactParserService";

// The shared data contract for the paste-first onboarding record — the work a
// (possibly anonymous) builder collects before an account exists. It is owned
// here, in src, because two route groups depend on it: the public landing
// hero (`app/(public)`) where a stranger starts a record, and the join flow
// (`app/(auth)/join`) that restores it and claims it. UI lives in those route
// folders; this pure contract does not belong to either, so it sits in lib.

// A work item collected during the (possibly anonymous) work step. Held in
// client state + sessionStorage until the builder claims the record, so it
// survives reloads and OAuth round-trips.
export interface JoinCandidate {
  id: string;
  source: "github" | "file" | "paste";
  title: string;
  artifact: ParsedArtifact;
  /** github candidates carry the repo url so we can dedupe against the picker. */
  repoUrl?: string;
  included: boolean;
  /** ISO timestamp of when this item entered the record (provenance). */
  addedAt: string;
}

// The collected record survives reloads and OAuth round-trips (GitHub,
// LinkedIn) in sessionStorage — same tab only, gone when the tab closes.
// Written by the landing record-starter and the join work step; restored by
// the join orchestrator.
export const JOIN_DRAFT_KEY = "bp-join-draft-v1";

export interface JoinDraft {
  candidates: JoinCandidate[];
  primaryId: string | null;
  /** Event slug when the record started from /join?ref=[event] (attribution). */
  ref: string | null;
}

/** Project create payload for a non-primary candidate (POST /api/builder/projects). */
export function projectBodyFromCandidate(
  candidate: JoinCandidate,
  skillCap = 8,
) {
  const isGithub = candidate.artifact.type === "github";
  const source = candidate.artifact.sourceUrl;
  const topics = candidate.artifact.metadata?.topics ?? [];
  return {
    title: candidate.title.trim(),
    description: candidate.artifact.description?.trim() || undefined,
    githubRepoUrl: isGithub ? source : undefined,
    projectUrl: !isGithub ? source : undefined,
    privacy: "private" as const,
    primarySkills: topics.slice(0, skillCap),
    evidenceBindings: {
      customUrls: (candidate.artifact.evidenceLinks ?? []).filter(Boolean),
    },
  };
}

/**
 * Honest trust label for a candidate, mirroring the vocabulary of the live
 * JSON twin (`/b/[handle]/json`). Preview-only — the server recomputes trust
 * from real sources after save.
 */
export function candidateTrust(candidate: JoinCandidate): string {
  if (candidate.source === "github") {
    return "sourced_from_github";
  }
  // A pasted GitHub URL that the parser actually enriched from the GitHub API
  // is sourced, not just linked. `enriched === false` means we fell back to a
  // URL-derived label and can only honestly call it a link.
  if (
    candidate.artifact.type === "github" &&
    candidate.artifact.enriched !== false
  ) {
    return "sourced_from_github";
  }
  if (candidate.source === "file") {
    return "extracted_from_document";
  }
  return candidate.artifact.sourceUrl
    ? "linked_by_builder"
    : "described_by_builder";
}
