/**
 * Row — one flush list item, built on a single layout engine.
 *
 * The engine is `Row`: a base primitive with a `register` recipe and named
 * slots (`leading` · `id` · `title` · `meta` · `trailing`). Two registers:
 *
 *   - `calm`  (Read.cv) — a dated entry, whitespace as the separator, no
 *      card or border. The title leads; meta sits to the right.
 *   - `dense` (Linear)  — leading glyph + mono id + title + inline chips +
 *      trailing meta, flush, with a hover band. The list-grade row.
 *
 * The eight product presets below are THIN arrangements of those slots —
 * `ActivityRow`, `ActionItemRow`, `ProjectRow`, `EvidenceRow`,
 * `MilestoneRow`, `OpportunityRow`, `SourceHealthRow`, `SignalNextAction`.
 * Each preserves its exact external props/API; only their internals route
 * through the engine. New list UI composes `Row` directly.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { m, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Circle,
} from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Button } from "./Button";
import { SkillChip } from "./Chip";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type RowTone = "neutral" | "success" | "warning" | "destructive" | "info";

/**
 * The `animated` entrance for a Row preset — the calm `enter` token with its
 * doctrine-mandated reduced-motion path (opacity-only). A generic row only
 * "arrives"; the heavier CATCH ("the builder's own work landing with weight")
 * stays an explicit call-site decision via <CatchList>, never a primitive
 * default. Returns spreadable motion props, or {} when not animated.
 */
function useRowEntrance(animated: boolean) {
  const reduce = useReducedMotion() ?? false;
  return animated
    ? {
        variants: ANIMATIONS.enter.resolve(reduce),
        initial: "initial" as const,
        animate: "animate" as const,
      }
    : {};
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ROW ENGINE — one base + a register recipe + slots.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const rowVariants = cva(
  // Shared spine: a flush, min-width-safe flex row that transitions only
  // color (calm motion — no transform bounce).
  "group/row flex min-w-0 transition-colors last:border-b-0",
  {
    variants: {
      register: {
        // Read.cv — dated entry, whitespace separator, no border or card.
        calm: "items-start gap-3 px-3 py-3",
        // Linear — flush, hairline-separated, hover band.
        dense: "items-start gap-3 border-b border-border px-3 py-3.5",
      },
      interactive: {
        true: "cursor-pointer",
        false: "",
      },
      selected: {
        true: "bg-muted",
        false: "bg-transparent",
      },
    },
    compoundVariants: [
      {
        interactive: true,
        selected: false,
        className: "hover:bg-muted/30",
      },
    ],
    defaultVariants: {
      register: "dense",
      interactive: false,
      selected: false,
    },
  },
);

export interface RowProps
  extends
    Omit<ComponentPropsWithoutRef<"div">, "title" | "id">,
    VariantProps<typeof rowVariants> {
  /** Leading slot — an icon glyph or status marker. */
  leading?: ReactNode;
  /** Monospace identifier slot (commit hash, short id, index). */
  id?: ReactNode;
  /** The primary line. A string is rendered as the standard title type. */
  title?: ReactNode;
  /** Eyebrow / kicker above the title. */
  eyebrow?: ReactNode;
  /** Supporting line under the title. */
  description?: ReactNode;
  /** Inline chips / badges that sit beside or under the title. */
  chips?: ReactNode;
  /** Right-aligned metadata (timestamp, count, freshness). */
  meta?: ReactNode;
  /** Far-right slot — a chevron, action, or affordance. */
  trailing?: ReactNode;
  /** Tone hint exposed as `data-tone` for downstream styling. */
  tone?: RowTone;
}

/**
 * The base Row. Arranges the five slots over the register layout. Presets
 * are thin wrappers that map their domain props onto these slots; new list
 * UI uses this directly.
 */
export function Row({
  register = "dense",
  interactive,
  selected,
  leading,
  id,
  title,
  eyebrow,
  description,
  chips,
  meta,
  trailing,
  tone = "neutral",
  className,
  children,
  ...props
}: RowProps) {
  return (
    <div
      data-slot="row"
      data-tone={tone}
      className={cn(
        rowVariants({ register, interactive, selected }),
        className,
      )}
      {...props}
    >
      {leading && (
        <span className="mt-0.5 flex shrink-0 items-center justify-center">
          {leading}
        </span>
      )}
      <div className="min-w-0 flex-1">
        {(eyebrow || chips) && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {eyebrow && <span className="eyebrow-strong">{eyebrow}</span>}
            {chips}
          </div>
        )}
        <div
          className={cn(
            "flex min-w-0 items-start justify-between gap-3",
            (eyebrow || chips) && "mt-1",
          )}
        >
          <div className="min-w-0">
            {title != null &&
              (typeof title === "string" ? (
                <p className="truncate text-sm font-medium text-foreground">
                  {id ? (
                    <span className="mr-2 font-mono text-xs text-foreground-tertiary">
                      {id}
                    </span>
                  ) : null}
                  {title}
                </p>
              ) : (
                title
              ))}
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
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WorkspaceRow — the dense workspace arrangement the readiness-style presets
// (Project / Evidence / SourceHealth / Signal) share. A thin pass over Row.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
    <Row
      register="dense"
      tone={tone}
      selected={selected}
      interactive={interactive}
      eyebrow={eyebrow}
      description={description}
      meta={meta}
      trailing={action}
      leading={
        icon ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-transparent text-foreground-secondary [&_svg]:size-4">
            {icon}
          </span>
        ) : undefined
      }
      chips={
        status && statusLabel ? (
          <Badge variant={status} appearance="light" size="sm">
            {statusLabel}
          </Badge>
        ) : undefined
      }
      title={
        <p className="truncate text-sm font-medium text-foreground">{title}</p>
      }
      className={className}
      {...props}
    >
      {children}
    </Row>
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
  const animationProps = useRowEntrance(animated);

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
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(e) => {
              e.stopPropagation();
              onSave();
            }}
            aria-label={saved ? "Remove saved item" : "Save item"}
            className={cn(saved && "text-foreground")}
          >
            <Bookmark
              aria-hidden
              className="size-5"
              fill={saved ? "currentColor" : "none"}
            />
          </Button>
        )}
        <ChevronRight
          aria-hidden
          className="size-5 text-foreground-secondary"
        />
      </div>
    </>
  );

  if (animated) {
    return (
      <m.div
        className={cn(
          "flex items-center justify-between gap-4 rounded-card p-5",
          "bg-transparent border border-border hover:border-border-hover",
          // Depth is the hairline, never a shadow; calm rows move color/opacity
          // only (no transform). (Doctrine: flat OSS-ecosystem telemetry.)
          "cursor-pointer transition-[background-color,border-color,opacity] duration-200",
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
        "flex items-center justify-between gap-4 rounded-card p-5",
        "bg-transparent border border-border hover:border-border-hover",
        // Depth is the hairline, never a shadow; calm rows move color/opacity
        // only (no transform). (Doctrine: flat OSS-ecosystem telemetry.)
        "cursor-pointer transition-[background-color,border-color,opacity] duration-200",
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
  commit: "bg-transparent text-success ring-success/30",
  milestone: "bg-transparent text-foreground ring-border",
  vouch: "bg-transparent text-foreground ring-border",
  opportunity: "bg-transparent text-warning ring-warning/30",
  default: "bg-transparent text-foreground-secondary ring-border",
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
  const animationProps = useRowEntrance(animated);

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
          "hover:bg-muted/30",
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
        "hover:bg-muted/30",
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
  // No transform feedback (banned: no hover-shift, no press-scale). Entrance is
  // the calm `enter` token; press feedback is a quiet CSS opacity dip below.
  const animationProps = useRowEntrance(animated);

  const content = (
    <>
      <span className="flex shrink-0 items-center justify-center text-foreground-secondary">
        {completed ? (
          <CheckCircle2 aria-hidden className="size-5 text-success" />
        ) : icon ? (
          icon
        ) : (
          <Circle aria-hidden className="size-5" />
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
      <ArrowRight
        aria-hidden
        className="size-4 shrink-0 text-foreground-secondary"
      />
    </>
  );

  if (animated) {
    return (
      <m.button
        className={cn(
          "flex items-center gap-3 w-full py-3.5 px-4 text-left",
          "rounded-card transition-colors",
          "hover:bg-muted/30 active:bg-muted/50",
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
        "rounded-card transition-colors",
        "hover:bg-muted/30",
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
  const animationProps = useRowEntrance(animated);

  const content = (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground-secondary">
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
          "border-b border-border",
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
        "border-b border-border",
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
  verified: { label: "Verified", status: "secondary", tone: "neutral" },
  "missing-source": {
    label: "Missing source",
    status: "secondary",
    tone: "neutral",
  },
  private: { label: "Private", status: "secondary", tone: "neutral" },
  weak: { label: "Weak evidence", status: "secondary", tone: "neutral" },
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
          <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-foreground-secondary transition-colors group-hover/row:text-foreground">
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
