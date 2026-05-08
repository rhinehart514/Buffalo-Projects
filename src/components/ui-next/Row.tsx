/**
 * Row - Buffalo Design System
 * Row components from .pen design kit
 * Opportunity, Activity, ActionItem, Milestone variants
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

import { SkillChip } from "./Chip";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { BACKGROUND } from "@/tokens";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPPORTUNITY ROW
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface OpportunityRowProps
  extends Omit<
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
  animated = true,
  className,
  ...props
}: OpportunityRowProps) {
  const Component = animated ? m.div : "div";

  const animationProps = animated
    ? {
        initial: { opacity: 0, y: 8 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true },
        transition: ANIMATIONS.transition.butter,
        whileHover: { backgroundColor: BACKGROUND.glass.fillElevated },
      }
    : {};

  return (
    // @ts-expect-error - Framer Motion types conflict
    <Component
      className={cn(
        "flex items-center justify-between gap-4 rounded-2xl p-5",
        "bg-glass-fill border border-glass-border",
        "backdrop-blur-surface cursor-pointer transition-all duration-200",
        "shadow-[0_4px_16px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.02)]",
        className,
      )}
      onClick={onClick}
      {...animationProps}
      {...props}
    >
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
    </Component>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ACTIVITY ROW — with colored left border
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

type ActivityType =
  | "commit"
  | "milestone"
  | "vouch"
  | "opportunity"
  | "default";

interface ActivityRowProps
  extends Omit<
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

const ACTIVITY_BORDER_COLORS: Record<ActivityType, string> = {
  commit: "border-l-success",
  milestone: "border-l-primary",
  vouch: "border-l-purple-500",
  opportunity: "border-l-warning",
  default: "border-l-foreground-secondary",
};

export function ActivityRow({
  type = "default",
  title,
  subtitle,
  timestamp,
  icon,
  animated = true,
  className,
  ...props
}: ActivityRowProps) {
  const Component = animated ? m.div : "div";

  const animationProps = animated
    ? {
        initial: { opacity: 0, x: -8 },
        whileInView: { opacity: 1, x: 0 },
        viewport: { once: true },
        transition: ANIMATIONS.transition.butter,
      }
    : {};

  return (
    // @ts-expect-error - Framer Motion types conflict
    <Component
      className={cn(
        "flex items-center gap-3 py-3 pl-3 border-l-2",
        ACTIVITY_BORDER_COLORS[type],
        className,
      )}
      {...animationProps}
      {...props}
    >
      {icon && (
        <span className="flex shrink-0 items-center justify-center text-foreground-secondary">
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
    </Component>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ACTION ITEM ROW — for quick actions / todo items
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ActionItemRowProps
  extends Omit<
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
  animated = true,
  className,
  ...props
}: ActionItemRowProps) {
  const Component = animated ? m.button : "button";

  const animationProps = animated
    ? {
        whileHover: { x: 4 },
        whileTap: { scale: 0.99 },
        transition: ANIMATIONS.transition.micro,
      }
    : {};

  return (
    // @ts-expect-error - Framer Motion types conflict
    <Component
      className={cn(
        "flex items-center gap-3 w-full py-3.5 px-4 text-left",
        "rounded-xl transition-colors",
        "hover:bg-glass-fill",
        completed && "opacity-50",
        className,
      )}
      {...animationProps}
      {...props}
    >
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
    </Component>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MILESTONE ROW — for milestone/work log entries
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface MilestoneRowProps
  extends Omit<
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
  const Component = animated ? m.div : "div";

  const animationProps = animated
    ? {
        initial: { opacity: 0, y: 8 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true },
        transition: ANIMATIONS.transition.butter,
      }
    : {};

  return (
    // @ts-expect-error - Framer Motion types conflict
    <Component
      className={cn(
        "flex items-start gap-3 py-3.5 px-4",
        "border-b border-divider",
        className,
      )}
      {...animationProps}
      {...props}
    >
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
    </Component>
  );
}
