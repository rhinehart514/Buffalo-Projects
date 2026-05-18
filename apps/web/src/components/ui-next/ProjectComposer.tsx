/**
 * ProjectComposer - Buffalo's composer-first proof capture surface.
 *
 * Use this when raw work needs to become structured evidence, trust gaps,
 * send drafts, or approval decisions. It wraps the low-level Composer with
 * Buffalo-specific modes, suggested actions, and approval context.
 */

"use client";

import {
  BarChart3,
  Camera,
  FileText,
  GitBranch,
  HelpCircle,
  Mic,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useMemo, type ComponentPropsWithoutRef, type ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Composer, type ComposerModel } from "./Composer";
import { Surface } from "./Surface";

import { cn } from "@/lib/utils";

export type ProjectComposerModeId =
  | "note"
  | "repo"
  | "screenshot"
  | "voice"
  | "metric"
  | "question";

export interface ProjectComposerMode {
  id: ProjectComposerModeId | (string & Record<never, never>);
  label: string;
  description?: string;
  placeholder: string;
  icon?: ReactNode;
}

export interface ProjectComposerAction {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
}

export interface ProjectComposerApproval {
  label: string;
  description: string;
  state?: "ready" | "needs-review" | "blocked";
  action?: ReactNode;
}

export const DEFAULT_PROJECT_COMPOSER_MODES: ProjectComposerMode[] = [
  {
    id: "note",
    label: "Receipt",
    description: "Raw proof",
    placeholder:
      "What did you ship or prove? Paste a shipped update, field note, blocker, or messy project context.",
    icon: <FileText aria-hidden className="size-4" />,
  },
  {
    id: "repo",
    label: "Repo",
    description: "Build receipt",
    placeholder:
      "Paste a GitHub repo, live URL, or commit note. Buffalo will look for proof, gaps, and strongest artifacts.",
    icon: <GitBranch aria-hidden className="size-4" />,
  },
  {
    id: "screenshot",
    label: "Screenshot",
    description: "Visual receipt",
    placeholder:
      "Describe the screenshot, upload the file, and say what it proves.",
    icon: <Camera aria-hidden className="size-4" />,
  },
  {
    id: "voice",
    label: "Voice",
    description: "Build log",
    placeholder:
      "Record or summarize what changed, what shipped, what blocked you, and what might become evidence.",
    icon: <Mic aria-hidden className="size-4" />,
  },
  {
    id: "metric",
    label: "Metric",
    description: "Outcome signal",
    placeholder:
      "Add a metric, result, usage signal, or outcome claim. Include where it came from if you can.",
    icon: <BarChart3 aria-hidden className="size-4" />,
  },
  {
    id: "question",
    label: "Question",
    description: "Find gaps",
    placeholder:
      "Ask what is missing, what is risky, what to send, or how a reviewer may read this project.",
    icon: <HelpCircle aria-hidden className="size-4" />,
  },
];

export const DEFAULT_PROJECT_COMPOSER_ACTIONS: ProjectComposerAction[] = [
  {
    id: "add-evidence",
    label: "Add receipt",
    description: "Attach source, proof, or provenance.",
    icon: <ShieldCheck aria-hidden className="size-4" />,
    variant: "primary",
  },
  {
    id: "find-gaps",
    label: "Find trust gaps",
    description: "Check missing proof and privacy risk.",
    icon: <Search aria-hidden className="size-4" />,
    variant: "secondary",
  },
  {
    id: "draft-send",
    label: "Draft send",
    description: "Turn this into a reviewer-ready note.",
    icon: <Send aria-hidden className="size-4" />,
    variant: "ghost",
  },
  {
    id: "publish-project",
    label: "Publish project",
    description: "Prepare public proof once checks pass.",
    icon: <Sparkles aria-hidden className="size-4" />,
    variant: "ghost",
  },
];

const APPROVAL_BADGE: Record<
  NonNullable<ProjectComposerApproval["state"]>,
  BadgeProps["variant"]
> = {
  ready: "success",
  "needs-review": "warning",
  blocked: "destructive",
};

export interface ProjectComposerProps extends Omit<
  ComponentPropsWithoutRef<"section">,
  "onSubmit"
> {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (
    value: string,
    mode: ProjectComposerMode,
    model?: ComposerModel,
  ) => void;
  modes?: ProjectComposerMode[];
  selectedModeId?: string;
  onModeChange?: (mode: ProjectComposerMode) => void;
  models?: ComposerModel[];
  selectedModelId?: string;
  onModelChange?: (model: ComposerModel) => void;
  actions?: ProjectComposerAction[];
  onAction?: (action: ProjectComposerAction) => void;
  approval?: ProjectComposerApproval;
  emptyTitle?: string;
  emptyDescription?: string;
  isSubmitting?: boolean;
  disabled?: boolean;
  allowAttachments?: boolean;
  onAttachFiles?: (files: FileList) => void;
}

export function ProjectComposer({
  value,
  onValueChange,
  onSubmit,
  modes = DEFAULT_PROJECT_COMPOSER_MODES,
  selectedModeId,
  onModeChange,
  models,
  selectedModelId,
  onModelChange,
  actions = DEFAULT_PROJECT_COMPOSER_ACTIONS,
  onAction,
  approval,
  emptyTitle = "What did you ship or prove?",
  emptyDescription = "Drop a repo, link, screenshot, metric, voice note, vouch, or messy update. Buffalo turns receipts into evidence, trust gaps, and sendable proof.",
  isSubmitting = false,
  disabled = false,
  allowAttachments = true,
  onAttachFiles,
  className,
  ...props
}: ProjectComposerProps) {
  const selectedMode = useMemo(
    () => modes.find((mode) => mode.id === selectedModeId) ?? modes[0],
    [modes, selectedModeId],
  );

  if (!selectedMode) {
    return null;
  }

  const approvalState = approval?.state ?? "needs-review";

  return (
    <Surface
      as="section"
      data-slot="project-composer"
      variant="raised"
      radius="xl"
      padding="lg"
      className={cn("space-y-4", className)}
      {...props}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Badge variant="info" appearance="light">
            <span className="inline-flex [&_svg]:size-3.5">
              {selectedMode.icon}
            </span>
            Proof composer
          </Badge>
          <h2 className="mt-3 max-w-[760px] text-[28px] font-semibold leading-tight text-foreground [text-wrap:balance]">
            {emptyTitle}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-secondary">
            {emptyDescription}
          </p>
        </div>

        {approval && (
          <div className="max-w-xs rounded-panel border border-glass-border bg-background p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">
                {approval.label}
              </p>
              <Badge
                variant={APPROVAL_BADGE[approvalState]}
                appearance="light"
                size="sm"
              >
                {approvalState === "ready"
                  ? "Ready"
                  : approvalState === "blocked"
                    ? "Blocked"
                    : "Review"}
              </Badge>
            </div>
            <p className="mt-1 text-xs leading-5 text-foreground-secondary">
              {approval.description}
            </p>
            {approval.action && <div className="mt-3">{approval.action}</div>}
          </div>
        )}
      </div>

      <Composer
        value={value}
        onValueChange={onValueChange}
        onSubmit={(submittedValue, model) =>
          onSubmit(submittedValue, selectedMode, model)
        }
        models={models}
        selectedModelId={selectedModelId}
        onModelChange={onModelChange}
        hideModelSelector
        isSubmitting={isSubmitting}
        disabled={disabled}
        allowAttachments={allowAttachments}
        onAttachFiles={onAttachFiles}
        placeholder={selectedMode.placeholder}
        minHeight={118}
        leadingControls={
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <div
              aria-label="Evidence type"
              className="flex min-w-0 flex-wrap items-center gap-1.5"
            >
              {modes.map((mode) => {
                const active = mode.id === selectedMode.id;

                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    title={mode.description}
                    disabled={disabled}
                    onClick={() => onModeChange?.(mode)}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-control border px-2.5 text-xs font-medium transition-colors",
                      active
                        ? "border-primary/35 bg-primary/10 text-primary"
                        : "border-transparent text-foreground-secondary hover:border-glass-border hover:bg-glass-fill hover:text-foreground",
                      disabled && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <span className="inline-flex shrink-0 [&_svg]:size-3.5">
                      {mode.icon}
                    </span>
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>

            {actions.length > 0 && (
              <>
                <span
                  aria-hidden
                  className="mx-1 hidden h-6 w-px bg-glass-border md:block"
                />
                <div
                  aria-label="Project actions"
                  className="flex min-w-0 flex-wrap items-center gap-1.5"
                >
                  {actions.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      title={action.description}
                      disabled={disabled || action.disabled}
                      onClick={() => onAction?.(action)}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors",
                        "text-foreground-secondary hover:bg-glass-fill hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50",
                        action.variant === "primary" &&
                          "bg-primary/10 text-primary hover:bg-primary/15",
                      )}
                    >
                      <span className="inline-flex shrink-0 [&_svg]:size-3.5">
                        {action.icon}
                      </span>
                      <span className="hidden lg:inline">{action.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        }
        trailingControls={
          <span className="hidden text-xs text-foreground-secondary sm:inline">
            Enter to capture
          </span>
        }
      />
    </Surface>
  );
}
