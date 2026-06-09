"use client";

import { useEffect, useState } from "react";

import { Badge, Card, CardDescription, CardMeta } from "@/components/ui-next";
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
export type VisibilityIntent = "link" | "publish" | "draft";
export type OwnershipIntent = "owned" | "contributed";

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

// ── Type badge ────────────────────────────────────────────────────────

const TYPE_LABELS: Record<string, string> = {
  github: "GitHub",
  notion: "Notion",
  social: "Link",
  url: "Website",
  text: "Description",
};

const TYPE_VARIANTS = {
  github: "success",
  notion: "secondary",
  social: "secondary",
  url: "secondary",
  text: "warning",
} as const;

export function TypeBadge({ type }: { type: string }) {
  const variant =
    TYPE_VARIANTS[type as keyof typeof TYPE_VARIANTS] ?? "secondary";

  return (
    <Badge
      variant={variant}
      size="sm"
      animated={false}
      className="rounded-full font-semibold uppercase tracking-[0.06em]"
    >
      {TYPE_LABELS[type] ?? type}
    </Badge>
  );
}

// ── Parsing animation dots ────────────────────────────────────────────

export function ParsingDots() {
  const [frame, setFrame] = useState(0);
  const frames = ["Parsing", "Parsing.", "Parsing..", "Parsing..."];

  useEffect(() => {
    const interval = setInterval(() => {
      setFrame((f) => (f + 1) % frames.length);
    }, 300);
    return () => clearInterval(interval);
  }, [frames.length]);

  return (
    <span className="font-mono text-[13px] text-foreground-secondary tabular-nums">
      {frames[frame]}
    </span>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────

function artifactEvidence(artifact: ParsedArtifact) {
  const evidence: string[] = [];
  if (artifact.sourceUrl) {
    evidence.push(artifact.type === "github" ? "Repo linked" : "Source linked");
  }
  if (artifact.metadata?.language) {
    evidence.push(artifact.metadata.language);
  }
  if (artifact.metadata?.stars) {
    evidence.push(`${artifact.metadata.stars} stars`);
  }
  if (artifact.metadata?.topics?.length) {
    evidence.push(...artifact.metadata.topics.slice(0, 2));
  }
  return evidence.slice(0, 4);
}

function nextWorkAction(artifact: ParsedArtifact) {
  if (!artifact.description) {
    return "Add one sentence about what changed because of the work.";
  }
  if (!artifact.sourceUrl) {
    return "Attach a repo, live URL, screenshot, or doc people can inspect.";
  }
  return "Clarify what changed, then choose when this work should be shared.";
}

function visibilityPreview(intent: VisibilityIntent) {
  if (intent === "publish") {
    return { label: "Public", variant: "success" as const };
  }
  if (intent === "link") {
    return { label: "Link-only", variant: "secondary" as const };
  }
  return { label: "Private", variant: "secondary" as const };
}

// Live work-page preview (join input step). This stays client-side and honest:
// it only reacts to text the builder has typed, then leaves richer parsing to
// the server step after Continue.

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

interface LivePreviewModel {
  source: LiveSource;
  title: string;
  description: string;
  chips: string[];
  isEmpty: boolean;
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

function truncate(value: string, length: number) {
  const trimmed = value.trim();
  if (trimmed.length <= length) {
    return trimmed;
  }
  return `${trimmed.slice(0, length - 1).trimEnd()}...`;
}

function normalizeDraftText(value: string) {
  return value
    .replace(/\bfocused\s+on([a-z])/gi, "focused on $1")
    .split("\n")
    .map((line) => line.replace(/[^\S\r\n]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function extractGithub(input: string) {
  return input.match(/github\.com\/([\w.-]+)\/([\w.-]+)/i);
}

function extractUrl(input: string): URL | null {
  const rawUrl = input.match(/https?:\/\/[^\s)]+/i)?.[0];
  if (!rawUrl) {
    return null;
  }
  try {
    return new URL(rawUrl);
  } catch {
    return null;
  }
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

function prettifySlug(value: string) {
  return value
    .replace(/\.git$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanTitleCandidate(value: string) {
  return value
    .replace(/\s+\b(?:for|with|that|to|because)\b.*$/i, "")
    .replace(/[.!?].*$/, "")
    .trim();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function titleFromDefinition(input: string) {
  const firstLine = normalizeDraftText(input).split("\n")[0]?.trim() ?? "";
  const definition = firstLine.match(
    /^([A-Za-z][A-Za-z0-9 .'-]{1,42}?)\s+(?:is|was|will be|became|becomes)\s+(?:a|an|the)\s+(.{8,})$/i,
  );
  if (definition?.[1]) {
    const title = cleanTitleCandidate(definition[1]);
    if (title.split(/\s+/).length <= 4) {
      return title;
    }
  }

  const action = firstLine.match(
    /^([A-Za-z][A-Za-z0-9 .'-]{1,42}?)\s+(?:helps|lets|allows|enables|connects|tracks|manages|organizes|automates|supports)\b/i,
  );
  if (action?.[1]) {
    const title = cleanTitleCandidate(action[1]);
    if (title.split(/\s+/).length <= 4) {
      return title;
    }
  }

  return "";
}

function titleFromStatement(input: string) {
  const definitionTitle = titleFromDefinition(input);
  if (definitionTitle) {
    return definitionTitle;
  }

  const firstLine = normalizeDraftText(input).split("\n")[0]?.trim() ?? "";
  const called = firstLine.match(
    /\b(?:called|named)\s+["']?([A-Za-z0-9][\w .-]{1,64})["']?/i,
  );
  if (called?.[1]) {
    return cleanTitleCandidate(called[1]);
  }

  const shipped = firstLine.match(
    /\b(?:built|building|made|shipped|launched|created)\s+(?:a|an|the)?\s*(?:project|app|site|tool)?\s*(?:called|named)?\s*["']?([A-Za-z0-9][\w .-]{2,64})["']?/i,
  );
  if (shipped?.[1]) {
    return cleanTitleCandidate(shipped[1]);
  }

  return firstLine;
}

function sentenceCase(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}`;
}

function polishDescription(value: string) {
  const cleaned = normalizeDraftText(value)
    .replace(/\s*\n\s*/g, " ")
    .replace(/^(?:a|an|the)\s+/i, (article) => article.toLowerCase())
    .replace(/\bthat\s+(?:is|was|will be)\s+/gi, "")
    .replace(/\s+\./g, ".")
    .trim();
  if (!cleaned) {
    return "";
  }
  const withPeriod = /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
  return sentenceCase(withPeriod);
}

function descriptionFromDefinition(input: string, title: string) {
  if (!title) {
    return "";
  }

  const firstLine = normalizeDraftText(input).split("\n")[0]?.trim() ?? "";
  const titlePattern = escapeRegex(title);
  const definition = firstLine.match(
    new RegExp(
      `^${titlePattern}\\s+(?:is|was|will be|became|becomes)\\s+(.+)$`,
      "i",
    ),
  );
  if (definition?.[1]) {
    return polishDescription(definition[1]);
  }

  const calledContext = firstLine.match(
    new RegExp(
      `\\b(?:called|named)\\s+["']?${titlePattern}["']?\\s+(.+)$`,
      "i",
    ),
  );
  if (calledContext?.[1]) {
    return polishDescription(calledContext[1]);
  }

  return "";
}

function deriveTitle(input: string, source: LiveSource): string {
  const text = normalizeDraftText(input);
  if (!text) {
    return "Your work page starts here";
  }

  const github = extractGithub(text);
  if (github?.[2]) {
    return prettifySlug(github[2]);
  }

  const url = extractUrl(text);
  if (source.kind === "resume") {
    const fileName = url?.pathname.split("/").filter(Boolean).pop();
    if (fileName) {
      return prettifySlug(decodeURIComponent(fileName).replace(/\.pdf$/i, ""));
    }
    return "Resume";
  }

  const statementTitle = titleFromStatement(text);
  if (statementTitle && statementTitle !== text) {
    return truncate(statementTitle, 64);
  }

  if (url) {
    return url.hostname.replace(/^www\./i, "");
  }

  return truncate(statementTitle || text, 64);
}

function deriveDescription(input: string, source: LiveSource, title: string) {
  const definitionDescription = descriptionFromDefinition(input, title);
  if (definitionDescription) {
    return truncate(definitionDescription, 120);
  }

  const lines = normalizeDraftText(input)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const candidate =
    lines.find(
      (line) =>
        !/^https?:\/\//i.test(line) &&
        line.toLocaleLowerCase() !== title.toLocaleLowerCase() &&
        !line.toLocaleLowerCase().startsWith(`${title.toLocaleLowerCase()} `),
    ) ??
    lines[0] ??
    "";

  if (!candidate || source.kind === "empty") {
    return source.helper;
  }
  if (candidate === title) {
    return source.helper;
  }
  return truncate(polishDescription(candidate), 120);
}

function buildChips(input: string, source: LiveSource) {
  const chips: string[] = [];
  const text = normalizeDraftText(input);
  const github = extractGithub(text);
  const url = extractUrl(text);
  const addChip = (chip: string) => {
    if (!chips.includes(chip)) {
      chips.push(chip);
    }
  };

  if (source.kind === "github" && github?.[1] && github[2]) {
    addChip(`${github[1]}/${github[2].replace(/\.git$/i, "")}`);
    addChip("Repo linked");
  } else if (source.kind === "resume") {
    addChip("Resume attached");
    if (/\.pdf\b/i.test(text)) {
      addChip("PDF");
    }
  } else if (source.kind === "website" && url) {
    addChip(url.hostname.replace(/^www\./i, ""));
    addChip("Live link");
  } else if (source.kind === "linkedin") {
    addChip("Profile link");
  } else if (source.kind === "document") {
    addChip("Doc linked");
  } else if (source.kind === "text" && text) {
    addChip("Manual note");
  }

  if (
    /\b(user|users|customer|customers|mentor|mentors|teammate|teammates|classmate|classmates|student|students|client|clients|team)\b/i.test(
      text,
    )
  ) {
    addChip("Audience mentioned");
  }
  if (/\b(shipped|launched|released|deployed|built|fixed)\b/i.test(text)) {
    addChip("Ship signal");
  }
  if (/\b(result|increased|reduced|saved|won|used by|improved)\b/i.test(text)) {
    addChip("Outcome signal");
  }
  if (/\b(?:campus|college|university|school|student|students)\b/i.test(text)) {
    addChip("Campus");
  }
  if (
    /\b(?:edtech|education|learning|classroom|course|courses)\b/i.test(text)
  ) {
    addChip("EdTech");
  }
  if (/\b(?:platform|marketplace|network|portal|workspace)\b/i.test(text)) {
    addChip("Platform");
  }

  if (chips.length === 0) {
    addChip("Drafting");
  }
  return chips.slice(0, 4);
}

function buildPreviewModel(input: string): LivePreviewModel {
  const source = detectSource(input);
  const title = deriveTitle(input, source);
  return {
    source,
    title,
    description: deriveDescription(input, source, title),
    chips: buildChips(input, source),
    isEmpty: !input.trim(),
  };
}

function ShimmerBar({ className }: { className?: string }) {
  return <div className={cn("h-2.5 rounded-full bg-muted", className)} />;
}

export function LiveWorkPreview({ input }: { input: string }) {
  const preview = buildPreviewModel(input);
  const { source } = preview;
  const SourceIcon = source.Icon;

  return (
    <Card
      variant="panel"
      radius="md"
      padding="md"
      className="h-full min-h-[270px] overflow-hidden"
      aria-hidden="true"
    >
      <div className="flex h-full flex-col gap-4">
        <div className="flex items-center gap-2.5">
          {SourceIcon && (
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-control border transition-[background-color,border-color,color] duration-200",
                source.kind === "github" &&
                  "border-success/20 bg-success/10 text-success",
                source.kind === "resume" &&
                  "border-success/20 bg-success/10 text-success",
                source.kind === "text" &&
                  "border-warning/20 bg-warning/10 text-warning",
                !["github", "resume", "text"].includes(source.kind) &&
                  "border-border bg-muted/45 text-foreground-secondary",
              )}
            >
              <SourceIcon aria-hidden="true" className="size-4" />
            </div>
          )}
          <div className="flex flex-1 flex-col gap-1.5">
            <span className="text-[12px] font-semibold leading-none text-foreground">
              First private work record
            </span>
            <span className="text-[11px] leading-none text-foreground-secondary">
              {preview.isEmpty
                ? "Waiting for one shipped thing"
                : `${source.label} signal detected`}
            </span>
          </div>
          <Badge
            variant="secondary"
            size="sm"
            animated={false}
            className="rounded-full"
          >
            Private
          </Badge>
        </div>

        <div className="h-px bg-border" />

        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center gap-2">
            <Badge
              variant={source.variant}
              appearance="light"
              size="sm"
              animated={false}
              className="rounded-full font-semibold uppercase tracking-[0.06em]"
            >
              {source.label}
            </Badge>
            {!preview.isEmpty && (
              <span className="text-[11px] text-foreground-secondary">
                auto-shaped
              </span>
            )}
          </div>
          {preview.isEmpty ? (
            <ShimmerBar className="h-3.5 w-3/4" />
          ) : (
            <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground transition-opacity duration-200">
              {preview.title}
            </p>
          )}
        </div>

        <div className="min-h-[54px] rounded-control bg-muted/35 px-3 py-2.5">
          {preview.isEmpty ? (
            <div className="flex flex-col gap-2">
              <ShimmerBar className="h-2 w-full opacity-70" />
              <ShimmerBar className="h-2 w-5/6 opacity-70" />
              <ShimmerBar className="h-2 w-2/3 opacity-50" />
            </div>
          ) : (
            <p className="line-clamp-2 text-[12px] leading-5 text-foreground-secondary">
              {preview.description}
            </p>
          )}
        </div>

        <div className="rounded-control border border-border bg-background/35 px-3 py-2.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-foreground-tertiary">
            Sources found
          </p>
          <div className="mt-2 flex min-h-5 flex-wrap gap-1.5">
            {preview.isEmpty ? (
              <>
                <ShimmerBar className="h-5 w-16 rounded-full" />
                <ShimmerBar className="h-5 w-20 rounded-full" />
                <ShimmerBar className="h-5 w-12 rounded-full" />
              </>
            ) : (
              preview.chips.map((chip) => (
                <Badge
                  key={chip}
                  variant="secondary"
                  appearance="light"
                  size="sm"
                  shape="circle"
                  animated={false}
                >
                  {chip}
                </Badge>
              ))
            )}
          </div>
        </div>

        <div className="mt-auto border-t border-border pt-3">
          <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-foreground-tertiary">
            Next best action
          </p>
          <p className="text-[12px] leading-5 text-foreground-secondary">
            {preview.isEmpty
              ? "Paste one work source and Buffalo Projects will shape the first record before signup."
              : source.nextAction}
          </p>
        </div>
      </div>
    </Card>
  );
}

// ── Generated page preview ────────────────────────────────────────────

export function GeneratedPagePreview({
  artifact,
  visibilityIntent,
}: {
  artifact: ParsedArtifact;
  visibilityIntent: VisibilityIntent;
}) {
  const evidence = artifactEvidence(artifact);
  const visibility = visibilityPreview(visibilityIntent);

  return (
    <div className="rounded-control border border-border bg-muted/25 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <CardMeta>First private work item</CardMeta>
          <p className="mt-1 line-clamp-2 text-[15px] font-semibold leading-5 text-foreground">
            {artifact.title}
          </p>
        </div>
        <Badge
          variant={visibility.variant}
          appearance="light"
          size="sm"
          animated={false}
          className="shrink-0 rounded-full"
        >
          {visibility.label}
        </Badge>
      </div>

      <div className="mt-3 flex flex-col gap-3">
        <CardDescription className="line-clamp-2 text-[13px] leading-5">
          {artifact.description ||
            "A private work record with the first source packet attached."}
        </CardDescription>

        {evidence.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {evidence.map((item) => (
              <Badge
                key={item}
                variant="secondary"
                appearance="light"
                size="sm"
                shape="circle"
                animated={false}
              >
                {item}
              </Badge>
            ))}
          </div>
        )}

        <div className="border-t border-border pt-3">
          <CardMeta>Next</CardMeta>
          <p className="mt-1 text-[13px] leading-5 text-foreground-secondary">
            {nextWorkAction(artifact)}
          </p>
        </div>
      </div>
    </div>
  );
}
