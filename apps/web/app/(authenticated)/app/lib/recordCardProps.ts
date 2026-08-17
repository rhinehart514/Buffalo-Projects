import { isProjectLive } from "../projects/projects-proof-triage";

import type { LogActorKind, LogEntry } from "./workLog";

import {
  type RecordCardStatus,
  type RecordEvidenceEntry,
  type RecordEvidenceKind,
} from "@/components/ui/RecordCard";
import type { Project, ProjectStage } from "@/types/domain";

// ─── Project → RecordCard mapping ────────────────────────────────────
// Pure, presentational mapping from the stored Project (+ its work log) to the
// shared RecordCard's props. Lives here, not inline in HomeScreen, so the focal
// card and any future RecordCard caller derive the SAME object the same way.
//
// Status is NEUTRAL FACT only (live / public / private / link-only /
// agent-active) — never a readiness grade. No-filler: a field with nothing real
// to say is simply omitted (undefined), so the card renders it as nothing.

function relativeDay(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) {
    return "just now";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}h ago`;
  }
  if (seconds < 604800) {
    return `${Math.floor(seconds / 86400)}d ago`;
  }
  return `${Math.floor(seconds / 604800)}w ago`;
}

function shortDate(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Neutral visibility/liveness facts for the status strip. Never a grade. */
export function projectStatuses(
  project: Project,
  hasAgentActivity: boolean,
): RecordCardStatus[] {
  const live = project.projectUrlStatus === "live" || isProjectLive(project);
  const out: RecordCardStatus[] = [];
  if (live) {
    out.push("live");
  }
  if (project.privacy === "public") {
    out.push("public");
  } else if (project.privacy === "link") {
    out.push("link-only");
  } else {
    out.push("private");
  }
  if (hasAgentActivity) {
    out.push("agent-active");
  }
  return out;
}

// A work-log actor maps to the evidence kind of the row it produced, so a
// commit reads as a commit and an agent/CLI write reads as a link — never a
// silent "file" fallback.
const ACTOR_KIND: Record<LogActorKind, RecordEvidenceKind> = {
  you: "link",
  github: "commit",
  agent: "link",
  cli: "commit",
};

/**
 * The strongest claim line for the card. Prefer an explicit proof statement,
 * then the project description. Returns undefined when there is nothing real to
 * say (no-filler) so the card omits the line entirely.
 */
export function projectClaim(project: Project): string | undefined {
  const proof = project.proofStatements?.find((s) => s.trim().length > 0);
  if (proof) {
    return proof.trim();
  }
  const description = project.description?.trim();
  return description || undefined;
}

/**
 * The most recent dated/typed work entries for this project, mapped to the
 * RecordCard evidence shape that the in-place disclosure reveals. Capped to the
 * recent few; the count passes separately so the card can show "N sources".
 */
export function projectEvidence(
  entries: LogEntry[],
  limit = 4,
): RecordEvidenceEntry[] {
  return entries.slice(0, limit).map((entry) => ({
    id: entry.id,
    kind: ACTOR_KIND[entry.actor.kind],
    title: entry.title,
    ...(entry.annotation ? { detail: entry.annotation } : {}),
    date: shortDate(entry.date),
    provenance: entry.actor.label,
  }));
}

/** Skills/tags read as a quiet signal line, not chip-soup. */
export function projectSkills(project: Project): string[] | undefined {
  const skills = project.primarySkills?.filter((s) => s.trim().length > 0);
  return skills && skills.length > 0 ? skills : undefined;
}

/** "Shipped 2d ago" — a neutral last-shipped fact, omitted when unknown. */
export function projectLastShipped(
  project: Project,
  entries: LogEntry[],
): string | undefined {
  const latest = entries[0]?.date ?? project.lastActiveAt;
  const ago = relativeDay(latest);
  return ago ? `Shipped ${ago}` : undefined;
}

// ─── State spine: Now / Next / Stage ─────────────────────────────────
// "Where the work is at" — the forward-looking state surfaced collapsed. Each
// piece derives from a REAL field (the latest work entry, the builder-authored
// currentAsk, the stored stage). No heuristic stage is invented: when stage is
// unknown the spine simply isn't shown (no-filler), never a fabricated position.

/** A short uppercase mono source label for the provenance chip ("GITHUB", "MCP"). */
const ACTOR_SOURCE: Record<LogActorKind, string> = {
  you: "Manual",
  github: "GitHub",
  agent: "MCP",
  cli: "CLI",
};

export interface ProjectNow {
  /** The latest shipped beat — what's happening now, in the builder's words. */
  title: string;
  /** Relative time of that beat ("2d ago"). */
  when: string;
  /** Who produced it ("you", "your agent"). */
  by: string;
  /** Uppercase mono source label ("GITHUB", "MCP"). */
  source: string;
  /** True when an agent produced the latest beat. */
  byAgent: boolean;
}

/**
 * The "Now" beat — the most recent work entry for this project, mapped to a
 * compact state line. Returns null when the project has no entries (the caller
 * degrades to a "just added" invitation, never a blank Now block).
 */
export function projectNow(entries: LogEntry[]): ProjectNow | null {
  const latest = entries[0];
  if (!latest) {
    return null;
  }
  const kind = latest.actor.kind;
  return {
    title: latest.title,
    when: relativeDay(latest.date),
    by: kind === "agent" ? "your agent" : kind === "you" ? "you" : "you",
    source: ACTOR_SOURCE[kind],
    byAgent: kind === "agent",
  };
}

/**
 * The "Next" forward edge — the builder-authored `currentAsk`. Returns
 * undefined when unset so the caller renders nothing (no-filler) and can offer
 * an inline "set what's next" affordance instead of fabricating a goal.
 */
export function projectNext(project: Project): string | undefined {
  const next = project.currentAsk?.trim();
  return next || undefined;
}

/**
 * The stored project stage, or undefined when unknown. We deliberately do NOT
 * derive a stage from heuristics — a sparse record reading "building" it never
 * declared would be a fabrication. Undefined → the spine isn't rendered.
 */
export function projectStage(project: Project): ProjectStage | undefined {
  return project.stage;
}

/**
 * Editorial evidence proof-line ("Deployed · GitHub · 41 commits"). One
 * confident statement of provenance from real fields — the 3-second "this is
 * real" verdict, artifact-agnostic. Returns undefined when nothing real to say.
 */
export function projectEvidenceLine(
  project: Project,
  entries: LogEntry[],
): string | undefined {
  const parts: string[] = [];
  const live = project.projectUrlStatus === "live" || isProjectLive(project);
  if (live) {
    parts.push("Deployed");
  } else if (project.githubRepoUrl || project.evidenceBindings?.githubRepo) {
    parts.push("GitHub");
  } else if (entries.some((e) => e.actor.kind === "agent")) {
    parts.push("Agent-logged");
  }
  if (live && (project.githubRepoUrl || project.evidenceBindings?.githubRepo)) {
    parts.push("GitHub");
  }
  if (project.metricValue && project.metricLabel) {
    parts.push(`${project.metricValue} ${project.metricLabel}`);
  } else if (entries.length > 0) {
    parts.push(
      `${entries.length} ${entries.length === 1 ? "update" : "updates"}`,
    );
  }
  return parts.length > 0 ? parts.join(" · ") : undefined;
}
