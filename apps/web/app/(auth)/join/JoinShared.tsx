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
import type { ParsedArtifact } from "@/services/artifactParserService";

// ── Shared types ──────────────────────────────────────────────────────

export type JoinStep = "input" | "preview" | "account";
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
