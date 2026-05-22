"use client";

import {
  GeneratedPagePreview,
  TypeBadge,
  type VisibilityIntent,
} from "./JoinShared";

import { Button, ChoiceCard, Surface } from "@/components/ui-next";
import { CheckCircle, Globe } from "@/icons";
import type { ParsedArtifact } from "@/services/artifactParserService";

const VISIBILITY_OPTIONS: Array<{
  value: VisibilityIntent;
  title: string;
  description: string;
}> = [
  {
    value: "link",
    title: "Link-only",
    description: "Shareable only with the exact URL.",
  },
  {
    value: "draft",
    title: "Private",
    description: "Save as a draft before sharing.",
  },
  {
    value: "publish",
    title: "Public",
    description: "Listed from your public profile.",
  },
];

export function JoinArtifactPreviewStep({
  artifact,
  visibilityIntent,
  onVisibilityIntent,
  onConfirm,
  onBack,
}: {
  artifact: ParsedArtifact;
  visibilityIntent: VisibilityIntent;
  onVisibilityIntent: (intent: VisibilityIntent) => void;
  onConfirm: (intent: VisibilityIntent) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground-secondary">
          Detected project
        </p>
      </div>

      <Surface
        variant="panel"
        radius="md"
        padding="md"
        className="flex flex-col gap-2.5"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-foreground leading-tight">
            {artifact.title}
          </h3>
          <TypeBadge type={artifact.type} />
        </div>

        {artifact.description && (
          <p className="text-[13px] text-foreground-secondary leading-relaxed line-clamp-3">
            {artifact.description}
          </p>
        )}

        {artifact.sourceUrl && (
          <div className="flex items-center gap-1.5">
            <Globe
              className="size-3 text-foreground-secondary"
              strokeWidth={1.5}
            />
            <span className="text-[12px] text-foreground-secondary truncate max-w-[300px]">
              {artifact.sourceUrl}
            </span>
          </div>
        )}

        {artifact.metadata && (
          <div className="flex items-center gap-3 pt-0.5">
            {artifact.metadata.language && (
              <span className="text-[12px] text-foreground-secondary">
                {artifact.metadata.language}
              </span>
            )}
            <span className="text-[12px] text-foreground-secondary">
              ★ {artifact.metadata.stars}
            </span>
            {artifact.metadata.topics.length > 0 && (
              <span className="text-[12px] text-foreground-secondary">
                {artifact.metadata.topics.slice(0, 3).join(", ")}
              </span>
            )}
          </div>
        )}
      </Surface>

      <GeneratedPagePreview
        artifact={artifact}
        visibilityIntent={visibilityIntent}
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {VISIBILITY_OPTIONS.map((option) => (
          <ChoiceCard
            key={option.value}
            selected={visibilityIntent === option.value}
            indicatorPosition="end"
            title={option.title}
            description={option.description}
            aria-pressed={visibilityIntent === option.value}
            onClick={() => onVisibilityIntent(option.value)}
            className="h-full px-3 py-2 text-[12px]"
          />
        ))}
      </div>

      <div className="flex gap-2.5 pt-1">
        <Button
          type="button"
          onClick={() => onConfirm(visibilityIntent)}
          variant="primary"
          size="lg"
          block
          leftIcon={<CheckCircle strokeWidth={2} />}
        >
          Continue
        </Button>
        <Button type="button" onClick={onBack} variant="secondary" size="lg">
          Edit
        </Button>
      </div>
    </div>
  );
}
