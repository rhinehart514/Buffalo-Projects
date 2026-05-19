/**
 * Row - dense components for opportunities, activity, actions, and milestones.
 */

"use client";

import { m } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Circle,
} from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { SkillChip } from "./Chip";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { BACKGROUND } from "@/tokens";

type RowTone = "neutral" | "success" | "warning" | "destructive" | "info";

interface WorkspaceRowProps extends ComponentPropsWithoutRef<"div"> {
  title: string;
  description?: string;
  eyebrow?: string;
  icon?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  status?: BadgeProps["variant"];
  statusLabel?: string;
  tone?: RowTone;
  selected?: boolean;
  interactive?: boolean;
}

function WorkspaceRow({
  title,
  description,
  eyebrow,
  icon,
  meta,
  action,
  status,
  statusLabel,
  tone = "neutral",
  selected,
  interactive,
  className,
  children,
  ...props
}: WorkspaceRowProps) {
  return (
    <div
      data-tone={tone}
      className={cn(
        "group flex min-w-0 items-start gap-3 border-b border-divider px-3 py-3.5 transition-colors last:border-b-0",
        selected ? "bg-primary-subtle" : "bg-transparent",
        interactive && "cursor-pointer hover:bg-surface-elevated",
        className,
      )}
      {...props}
    >
      {icon && (
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-control border border-glass-border bg-surface-elevated text-foreground-secondary [&_svg]:size-4">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {eyebrow && (
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
              {eyebrow}
            </span>
          )}
          {status && statusLabel && (
            <Badge variant={status} appearance="light" size="sm">
              {statusLabel}
            </Badge>
          )}
        </div>
        <div className="mt-1 flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {title}
            </p>
            {description && (
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-foreground-secondary">
                {description}
              </p>
            )}
          </div>
          {meta && (
            <div className="shrink-0 text-right text-xs text-foreground-secondary">
              {meta}
            </div>
          )}
        </div>
        {children && <div className="mt-3">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPPORTUNITY ROW
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface OpportunityRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  title: string;
  meta: string;
  tags?: string[];
  saved?: boolean;
  onSave?: () => void;
  onClick?: () => void;
  animated?: boolean;
}

export function OpportunityRow({
  title,
  meta,
  tags = [],
  saved = false,
  onSave,
  onClick,
  animated = false,
  className,
  ...props
}: OpportunityRowProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const animationProps = animated
    ? {
        transition: ANIMATIONS.transition.butter,
        whileHover: { backgroundColor: BACKGROUND.glass.fillElevated },
      }
    : {};

  const content = (
    <>
      <div className="flex flex-col gap-2 min-w-0">
        <h4 className="font-sans text-base font-semibold text-foreground truncate">
          {title}
        </h4>
        <p className="text-sm text-foreground-secondary">{meta}</p>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-1">
            {tags.slice(0, 3).map((tag) => (
              <SkillChip key={tag} skill={tag} size="sm" />
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {onSave && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSave();
            }}
            className={cn(
              "p-2 rounded-lg transition-colors",
              saved
                ? "text-primary"
                : "text-foreground-secondary hover:text-foreground-secondary",
            )}
          >
            <Bookmark
              className="h-5 w-5"
              fill={saved ? "currentColor" : "none"}
            />
          </button>
        )}
        <ChevronRight className="h-5 w-5 text-foreground-secondary" />
      </div>
    </>
  );

  if (animated) {
    return (
      <m.div
        className={cn(
          "flex items-center justify-between gap-4 rounded-2xl p-5",
          "bg-surface-elevated border border-glass-border",
          " cursor-pointer transition-[background-color,border-color,box-shadow,opacity,transform] duration-200",
          "shadow-lg",
          className,
        )}
        onClick={onClick}
        {...animationProps}
        {...motionSafeProps}
      >
        {content}
      </m.div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 rounded-2xl p-5",
        "bg-surface-elevated border border-glass-border",
        " cursor-pointer transition-[background-color,border-color,box-shadow,opacity,transform] duration-200",
        "shadow-lg",
        className,
      )}
      onClick={onClick}
      {...props}
    >
      {content}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ACTIVITY ROW - compact evidence and workflow activity
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

type ActivityType =
  | "commit"
  | "milestone"
  | "vouch"
  | "opportunity"
  | "default";

interface ActivityRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  type?: ActivityType;
  title: string;
  subtitle?: string;
  timestamp?: string;
  icon?: ReactNode;
  animated?: boolean;
}

const ACTIVITY_TONE_STYLES: Record<ActivityType, string> = {
  commit: "bg-success/10 text-success ring-success/20",
  milestone: "bg-primary/10 text-primary ring-primary/20",
  vouch: "bg-info/10 text-info ring-info/20",
  opportunity: "bg-warning/10 text-warning ring-warning/20",
  default: "bg-surface-elevated text-foreground-secondary ring-glass-border",
};

export function ActivityRow({
  type = "default",
  title,
  subtitle,
  timestamp,
  icon,
  animated = false,
  className,
  ...props
}: ActivityRowProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const animationProps = animated
    ? {
        transition: ANIMATIONS.transition.butter,
      }
    : {};

  const content = (
    <>
      {icon && (
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-control ring-1",
            ACTIVITY_TONE_STYLES[type],
          )}
        >
          {icon}
        </span>
      )}
      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
        <span className="text-sm font-medium text-foreground truncate">
          {title}
        </span>
        {subtitle && (
          <span className="text-xs text-foreground-secondary truncate">
            {subtitle}
          </span>
        )}
      </div>
      {timestamp && (
        <span className="text-xs text-foreground-secondary shrink-0">
          {timestamp}
        </span>
      )}
    </>
  );

  if (animated) {
    return (
      <m.div
        className={cn(
          "flex items-center gap-3 rounded-panel px-3 py-3 transition-colors",
          "hover:bg-surface-elevated",
          className,
        )}
        {...animationProps}
        {...motionSafeProps}
      >
        {content}
      </m.div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-panel px-3 py-3 transition-colors",
        "hover:bg-surface-elevated",
        className,
      )}
      {...props}
    >
      {content}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ACTION ITEM ROW — for quick actions / todo items
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ActionItemRowProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  label: string;
  description?: string;
  icon?: ReactNode;
  completed?: boolean;
  animated?: boolean;
}

export function ActionItemRow({
  label,
  description,
  icon,
  completed = false,
  animated = false,
  className,
  ...props
}: ActionItemRowProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const animationProps = animated
    ? {
        whileHover: { x: 4 },
        whileTap: { scale: 0.99 },
        transition: ANIMATIONS.transition.micro,
      }
    : {};

  const content = (
    <>
      <span className="flex shrink-0 items-center justify-center text-foreground-secondary">
        {completed ? (
          <CheckCircle2 className="h-5 w-5 text-success" />
        ) : icon ? (
          icon
        ) : (
          <Circle className="h-5 w-5" />
        )}
      </span>
      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
        <span
          className={cn(
            "text-sm font-medium",
            completed
              ? "text-foreground-secondary line-through"
              : "text-foreground",
          )}
        >
          {label}
        </span>
        {description && (
          <span className="text-xs text-foreground-secondary">
            {description}
          </span>
        )}
      </div>
      <ArrowRight className="h-4 w-4 text-foreground-secondary shrink-0" />
    </>
  );

  if (animated) {
    return (
      <m.button
        className={cn(
          "flex items-center gap-3 w-full py-3.5 px-4 text-left",
          "rounded-xl transition-colors",
          "hover:bg-surface-elevated",
          completed && "opacity-50",
          className,
        )}
        {...animationProps}
        {...motionSafeProps}
      >
        {content}
      </m.button>
    );
  }

  return (
    <button
      className={cn(
        "flex items-center gap-3 w-full py-3.5 px-4 text-left",
        "rounded-xl transition-colors",
        "hover:bg-surface-elevated",
        completed && "opacity-50",
        className,
      )}
      {...props}
    >
      {content}
    </button>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MILESTONE ROW — for milestone/work log entries
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface MilestoneRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  week: number | string;
  shipped: string;
  learned?: string;
  date?: string;
  animated?: boolean;
}

export function MilestoneRow({
  week,
  shipped,
  learned,
  date,
  animated = true,
  className,
  ...props
}: MilestoneRowProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const animationProps = animated
    ? {
        transition: ANIMATIONS.transition.butter,
      }
    : {};

  const content = (
    <>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-info-muted text-xs font-semibold text-primary">
        {week}
      </span>
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <span className="text-sm font-medium text-foreground">{shipped}</span>
        {learned && (
          <span className="text-xs text-foreground-secondary">{learned}</span>
        )}
      </div>
      {date && (
        <span className="text-xs text-foreground-secondary shrink-0">
          {date}
        </span>
      )}
    </>
  );

  if (animated) {
    return (
      <m.div
        className={cn(
          "flex items-start gap-3 py-3.5 px-4",
          "border-b border-divider",
          className,
        )}
        {...animationProps}
        {...motionSafeProps}
      >
        {content}
      </m.div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-start gap-3 py-3.5 px-4",
        "border-b border-divider",
        className,
      )}
      {...props}
    >
      {content}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROJECT ROW — dense project list item for proof workspaces
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ProjectRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  claim?: string;
  readiness?: "ready" | "needs-evidence" | "private-risk" | "draft";
  evidenceCount?: number;
  updatedAt?: string;
  action?: ReactNode;
  selected?: boolean;
}

const PROJECT_READINESS: Record<
  NonNullable<ProjectRowProps["readiness"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  ready: { label: "Ready", status: "success", tone: "success" },
  "needs-evidence": {
    label: "Missing evidence",
    status: "warning",
    tone: "warning",
  },
  "private-risk": {
    label: "Private risk",
    status: "secondary",
    tone: "neutral",
  },
  draft: { label: "Draft", status: "outline", tone: "neutral" },
};

export function ProjectRow({
  title,
  claim,
  readiness = "draft",
  evidenceCount,
  updatedAt,
  action,
  selected,
  className,
  ...props
}: ProjectRowProps) {
  const readinessConfig = PROJECT_READINESS[readiness];

  return (
    <WorkspaceRow
      title={title}
      description={claim}
      eyebrow="Project"
      status={readinessConfig.status}
      statusLabel={readinessConfig.label}
      tone={readinessConfig.tone}
      selected={selected}
      interactive
      meta={
        <div>
          {typeof evidenceCount === "number" && (
            <p className="font-medium text-foreground">
              {evidenceCount} sources
            </p>
          )}
          {updatedAt && <p className="mt-0.5">{updatedAt}</p>}
        </div>
      }
      action={action ?? <ChevronRight aria-hidden className="mt-2 size-4" />}
      className={className}
      {...props}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EVIDENCE ROW — inspectable proof object
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface EvidenceRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  sourceType: string;
  description?: string;
  state?: "verified" | "missing-source" | "private" | "weak";
  freshness?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

const EVIDENCE_STATE: Record<
  NonNullable<EvidenceRowProps["state"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  verified: { label: "Verified", status: "success", tone: "success" },
  "missing-source": {
    label: "Missing source",
    status: "warning",
    tone: "warning",
  },
  private: { label: "Private", status: "secondary", tone: "neutral" },
  weak: { label: "Weak evidence", status: "warning", tone: "warning" },
};

export function EvidenceRow({
  title,
  sourceType,
  description,
  state = "verified",
  freshness,
  icon,
  action,
  className,
  ...props
}: EvidenceRowProps) {
  const stateConfig = EVIDENCE_STATE[state];

  return (
    <WorkspaceRow
      title={title}
      description={description}
      eyebrow={sourceType}
      icon={icon}
      status={stateConfig.status}
      statusLabel={stateConfig.label}
      tone={stateConfig.tone}
      interactive
      meta={freshness}
      action={action ?? <ChevronRight aria-hidden className="mt-2 size-4" />}
      className={className}
      {...props}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SOURCE HEALTH ROW — source contribution, not integration decoration
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface SourceHealthRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  description?: string;
  state?:
    | "contributing"
    | "connected"
    | "stale"
    | "permission-issue"
    | "rate-limited"
    | "no-usable-evidence"
    | "disconnected";
  contribution?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

const SOURCE_HEALTH_STATE: Record<
  NonNullable<SourceHealthRowProps["state"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  contributing: {
    label: "Contributes proof",
    status: "success",
    tone: "success",
  },
  connected: { label: "Connected", status: "info", tone: "info" },
  stale: { label: "Stale", status: "warning", tone: "warning" },
  "permission-issue": {
    label: "Permission issue",
    status: "destructive",
    tone: "destructive",
  },
  "rate-limited": {
    label: "Rate-limited",
    status: "warning",
    tone: "warning",
  },
  "no-usable-evidence": {
    label: "No usable evidence",
    status: "warning",
    tone: "warning",
  },
  disconnected: { label: "Disconnected", status: "secondary", tone: "neutral" },
};

export function SourceHealthRow({
  title,
  description,
  state = "connected",
  contribution,
  icon,
  action,
  className,
  ...props
}: SourceHealthRowProps) {
  const stateConfig = SOURCE_HEALTH_STATE[state];

  return (
    <WorkspaceRow
      title={title}
      description={description}
      eyebrow="Source"
      icon={icon}
      status={stateConfig.status}
      statusLabel={stateConfig.label}
      tone={stateConfig.tone}
      meta={contribution}
      action={action ?? <ChevronRight aria-hidden className="mt-2 size-4" />}
      interactive
      className={className}
      {...props}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SIGNAL NEXT ACTION — signal interpreted as what to do next
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface SignalNextActionProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  description?: string;
  signal?:
    | "viewed"
    | "ignored"
    | "clicked"
    | "vouched"
    | "asked"
    | "stale"
    | "improved";
  actionLabel?: string;
  action?: ReactNode;
}

const SIGNAL_STATE: Record<
  NonNullable<SignalNextActionProps["signal"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  viewed: { label: "Viewed", status: "info", tone: "info" },
  ignored: { label: "No response", status: "warning", tone: "warning" },
  clicked: { label: "Clicked", status: "info", tone: "info" },
  asked: { label: "Question", status: "warning", tone: "warning" },
  vouched: { label: "Vouched", status: "success", tone: "success" },
  stale: { label: "Stale", status: "warning", tone: "warning" },
  improved: { label: "Improved", status: "success", tone: "success" },
};

export function SignalNextAction({
  title,
  description,
  signal = "viewed",
  actionLabel,
  action,
  className,
  ...props
}: SignalNextActionProps) {
  const signalConfig = SIGNAL_STATE[signal];

  return (
    <WorkspaceRow
      title={title}
      description={description}
      eyebrow="Signal"
      status={signalConfig.status}
      statusLabel={signalConfig.label}
      tone={signalConfig.tone}
      action={
        action ??
        (actionLabel ? (
          <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
            {actionLabel}
            <ArrowRight aria-hidden className="size-3.5" />
          </span>
        ) : undefined)
      }
      interactive={Boolean(action || actionLabel)}
      className={className}
      {...props}
    />
  );
}
