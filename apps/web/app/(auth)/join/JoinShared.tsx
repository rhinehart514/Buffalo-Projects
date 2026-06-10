"use client";

import {
  Check,
  FileText,
  Github,
  Link2,
  Linkedin,
  Lock,
  MessageSquare,
} from "@/icons";
import { cn } from "@/lib/utils";
import type { ParsedArtifact } from "@/services/artifactParserService";

// ── Shared types ──────────────────────────────────────────────────────

// Paste-first onboarding: the visitor sees their work as a record before any
// account exists (extraction APIs are public + IP rate-limited), then claims
// it. The account is the "keep" gate, not the entrance.
export type JoinStep = "work" | "account";

// A work item collected during the (possibly anonymous) work step. Held in
// client state + sessionStorage until the builder claims the record, so it
// survives OAuth round-trips.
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

// ── Step rail ─────────────────────────────────────────────────────────
// Editorial progress, not a SaaS circle-stepper. Mono indices + a single
// hairline track that fills — reads like a ledger, which is what the product
// is. (DESIGN.md: no numbered 1-2-3 chrome; machine-readable, not mechanical.)

const JOIN_STEPS: ReadonlyArray<{
  id: JoinStep;
  index: string;
  label: string;
}> = [
  { id: "work", index: "01", label: "Your work" },
  { id: "account", index: "02", label: "Claim it" },
];

export function JoinStepRail({ current }: { current: JoinStep }) {
  const currentIndex = JOIN_STEPS.findIndex((step) => step.id === current);
  const fill = currentIndex <= 0 ? "50%" : "100%";

  return (
    <div className="mb-8" aria-label="Onboarding progress">
      <div className="flex items-baseline justify-between">
        {JOIN_STEPS.map((step, index) => {
          const state =
            index < currentIndex
              ? "done"
              : index === currentIndex
                ? "current"
                : "upcoming";
          return (
            <div key={step.id} className="flex items-baseline gap-2">
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
                  state === "current"
                    ? "text-success"
                    : state === "done"
                      ? "text-success/60"
                      : "text-foreground-tertiary",
                )}
              >
                {step.index}
              </span>
              <span
                className={cn(
                  "text-[12.5px] font-medium tracking-tight",
                  state === "upcoming"
                    ? "text-foreground-tertiary"
                    : "text-foreground",
                )}
              >
                {step.label}
              </span>
              {state === "done" && (
                <Check
                  className="size-3 text-success/60"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 h-[2px] w-full overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-success transition-[width] duration-500 ease-out"
          style={{ width: fill }}
        />
      </div>
    </div>
  );
}

// ── Privacy promise ───────────────────────────────────────────────────
// The trust spine of onboarding. Honest: nothing auto-publishes — public is
// always a deliberate, manual step, today or later. No expiry language.

export function JoinPrivacyNote({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-card border border-border bg-muted/20 px-3.5 py-3",
        className,
      )}
    >
      <Lock
        className="mt-0.5 size-3.5 shrink-0 text-success"
        strokeWidth={1.9}
        aria-hidden="true"
      />
      <p className="text-[12px] leading-5 text-foreground-secondary">
        <span className="font-medium text-foreground">
          Private by default — and it stays that way.
        </span>{" "}
        Nothing you add here is ever public until you publish it yourself.
        There&apos;s no auto-sharing, now or later; going public is always a
        deliberate step you take.
      </p>
    </div>
  );
}

// ── Live source detection ─────────────────────────────────────────────
// Client-side detection of what the builder typed into the paste box. Used
// for the honest text marker under the input (DESIGN.md: reflect the
// detected source with a marker; never fake generation activity).

type LiveSourceKind =
  | "empty"
  | "github"
  | "resume"
  | "linkedin"
  | "document"
  | "website"
  | "text";

type LiveBadgeVariant = "success" | "secondary" | "warning";

export interface LiveSource {
  kind: LiveSourceKind;
  label: string;
  variant: LiveBadgeVariant;
  Icon?: typeof Github;
  helper: string;
  nextAction: string;
}

const SOURCE_CONFIG: Record<LiveSourceKind, LiveSource> = {
  empty: {
    kind: "empty",
    label: "Work record",
    variant: "secondary",
    helper: "Paste a repo, resume, link, or one shipped thing.",
    nextAction: "Add one concrete source to start the record.",
  },
  github: {
    kind: "github",
    label: "GitHub",
    variant: "success",
    Icon: Github,
    helper:
      "Repo signal detected. Buffalo can turn this into inspectable work.",
    nextAction: "Add what changed, who used it, or why the repo matters.",
  },
  resume: {
    kind: "resume",
    label: "Resume",
    variant: "success",
    Icon: FileText,
    helper:
      "Resume signal detected. The record should anchor it to shipped work.",
    nextAction: "Add one project link or outcome so the resume has a source.",
  },
  linkedin: {
    kind: "linkedin",
    label: "LinkedIn",
    variant: "secondary",
    Icon: Linkedin,
    helper:
      "Profile link detected. This can support identity, not replace work.",
    nextAction: "Add a project, repo, or shipped work beside the profile.",
  },
  document: {
    kind: "document",
    label: "Document",
    variant: "secondary",
    Icon: FileText,
    helper:
      "Document link detected. Buffalo will keep it attached as evidence.",
    nextAction: "Add a short note about what this document supports.",
  },
  website: {
    kind: "website",
    label: "Website",
    variant: "secondary",
    Icon: Link2,
    helper: "Live link detected. This can become an inspectable project entry.",
    nextAction: "Add the shipped change, audience, or result behind the link.",
  },
  text: {
    kind: "text",
    label: "Description",
    variant: "warning",
    Icon: MessageSquare,
    helper: "Description detected. This is enough to start without a link.",
    nextAction:
      "Attach a repo, live URL, screenshot, resume, or collaborator next.",
  },
};

function extractGithub(input: string) {
  return input.match(/github\.com\/([\w.-]+)\/([\w.-]+)/i);
}

export function detectSource(input: string): LiveSource {
  const text = input.trim();
  if (!text) {
    return SOURCE_CONFIG.empty;
  }
  if (extractGithub(text)) {
    return SOURCE_CONFIG.github;
  }
  if (/\b(resume|cv|curriculum vitae)\b/i.test(text) || /\.pdf\b/i.test(text)) {
    return SOURCE_CONFIG.resume;
  }
  if (/linkedin\.com/i.test(text)) {
    return SOURCE_CONFIG.linkedin;
  }
  if (/docs\.google\.com|notion\.site|notion\.so/i.test(text)) {
    return SOURCE_CONFIG.document;
  }
  if (
    /^https?:\/\//i.test(text) ||
    /\b[\w-]+\.(com|org|io|dev|app|net|ai|co|xyz|sh|edu)\b/i.test(text)
  ) {
    return SOURCE_CONFIG.website;
  }
  return SOURCE_CONFIG.text;
}
