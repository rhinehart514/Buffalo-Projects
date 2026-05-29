"use client";

import { useEffect, useState } from "react";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";
import { cn } from "@/lib/utils";
import type { ParsedArtifact } from "@/services/artifactParserService";

// ── Shared types ──────────────────────────────────────────────────────

export type JoinStep = "input" | "account";
export type VisibilityIntent = "link" | "publish" | "draft";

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

function nextProofAction(artifact: ParsedArtifact) {
  if (!artifact.description) {
    return "Add one sentence about what changed because of the work.";
  }
  if (!artifact.sourceUrl) {
    return "Attach a repo, live URL, screenshot, or doc people can inspect.";
  }
  return "Ask one user, teammate, mentor, or classmate to vouch for what they saw.";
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

// ── Live work-page preview (join input step) ──────────────────────────
//
// Reacts to the raw input as the builder types. Honest by construction:
// it only echoes what was actually typed (first line → title) plus a
// cheap client-side guess at the source kind. Everything we haven't
// verified stays skeleton — no fabricated parse results. The blue pulse
// reads as "live" (the brand's success/active channel).

function detectSource(input: string): {
  label: string;
  variant: "success" | "secondary" | "warning";
} {
  const t = input.trim();
  if (!t) {
    return { label: "Work page", variant: "secondary" };
  }
  if (/github\.com/i.test(t)) {
    return { label: "GitHub", variant: "success" };
  }
  if (
    /^https?:\/\//i.test(t) ||
    /\b[\w-]+\.(com|org|io|dev|app|net|ai|co|xyz|sh)\b/i.test(t)
  ) {
    return { label: "Website", variant: "secondary" };
  }
  return { label: "Description", variant: "warning" };
}

function deriveTitle(input: string): string {
  const firstLine = input.trim().split("\n")[0]?.trim() ?? "";
  if (!firstLine) {
    return "";
  }
  const gh = firstLine.match(/github\.com\/[\w.-]+\/([\w.-]+)/i);
  if (gh?.[1]) {
    return gh[1].replace(/\.git$/i, "");
  }
  const url = firstLine.match(/^https?:\/\/(?:www\.)?([^/\s]+)/i);
  if (url?.[1] && firstLine.length < 64) {
    return url[1];
  }
  return firstLine.length > 60 ? `${firstLine.slice(0, 60)}…` : firstLine;
}

function ShimmerBar({ className }: { className?: string }) {
  return <div className={cn("h-2.5 rounded-full bg-muted", className)} />;
}

export function LiveWorkPreview({ input }: { input: string }) {
  const hasInput = input.trim().length > 0;
  const source = detectSource(input);
  const title = deriveTitle(input);

  return (
    <Card
      variant="panel"
      radius="md"
      padding="md"
      className="h-full"
      aria-hidden="true"
    >
      <div className="flex h-full flex-col gap-4">
        {/* Identity row */}
        <div className="flex items-center gap-2.5">
          <div className="size-8 shrink-0 rounded-full bg-muted" />
          <div className="flex flex-1 flex-col gap-1.5">
            <ShimmerBar className="w-24" />
            <ShimmerBar className="h-2 w-16 opacity-60" />
          </div>
          <Badge
            variant="secondary"
            size="sm"
            animated={false}
            className="rounded-full"
          >
            Link-only
          </Badge>
        </div>

        <div className="h-px bg-border" />

        {/* Project title — fills in from the input */}
        <div className="flex flex-col gap-2">
          <div>
            <Badge
              variant={source.variant}
              size="sm"
              animated={false}
              className="rounded-full font-semibold uppercase tracking-[0.06em]"
            >
              {source.label}
            </Badge>
          </div>
          {hasInput ? (
            <p className="text-[15px] font-semibold leading-snug text-foreground transition-opacity duration-200">
              {title}
            </p>
          ) : (
            <ShimmerBar className="h-3.5 w-3/4" />
          )}
        </div>

        {/* Description skeleton */}
        <div className="flex flex-col gap-2">
          <ShimmerBar className="h-2 w-full opacity-70" />
          <ShimmerBar className="h-2 w-5/6 opacity-70" />
          <ShimmerBar className="h-2 w-2/3 opacity-50" />
        </div>

        {/* Evidence chips skeleton */}
        <div className="flex flex-wrap gap-1.5">
          <ShimmerBar className="h-5 w-16 rounded-full" />
          <ShimmerBar className="h-5 w-20 rounded-full" />
          <ShimmerBar className="h-5 w-12 rounded-full" />
        </div>

        {/* Live footer */}
        <div className="mt-auto flex items-center gap-2 pt-2">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          <span className="text-[12px] text-foreground-secondary">
            {hasInput ? "building your page…" : "your page builds as you type"}
          </span>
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
    <Card variant="panel" radius="md" padding="md">
      <div className="flex items-start justify-between gap-3">
        <CardHeader className="mb-0 min-w-0">
          <CardMeta>Generated page preview</CardMeta>
          <CardTitle>{artifact.title}</CardTitle>
        </CardHeader>
        <Badge
          variant={visibility.variant}
          size="sm"
          animated={false}
          className="rounded-full"
        >
          {visibility.label}
        </Badge>
      </div>

      <CardContent className="gap-3">
        <CardDescription>
          {artifact.description ||
            "A focused profile with the first evidence item attached."}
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
          <CardMeta>Next project action</CardMeta>
          <p className="mt-1 text-[13px] text-foreground">
            {nextProofAction(artifact)}
          </p>
        </div>

        <div className="border-t border-border pt-3">
          <p className="text-[13px] text-foreground">
            After the page is created, Buffalo will prompt you to request one
            vouch for this project.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
