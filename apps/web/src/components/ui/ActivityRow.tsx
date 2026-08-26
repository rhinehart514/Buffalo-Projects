"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { useRowEntrance } from "./rowMotion";

import { cn } from "@/lib/utils";

export type ActivityType =
  | "commit"
  | "milestone"
  | "vouch"
  | "opportunity"
  | "default";

export interface ActivityRowProps extends Omit<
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
  const classes = cn(
    "bp-hover-surface flex items-center gap-3 rounded-panel border border-transparent px-3 py-3 hover:bg-muted/30",
    className,
  );
  const content = (
    <>
      {icon ? (
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-control ring-1",
            ACTIVITY_TONE_STYLES[type],
          )}
        >
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-medium text-foreground">
          {title}
        </span>
        {subtitle ? (
          <span className="truncate text-xs text-foreground-secondary">
            {subtitle}
          </span>
        ) : null}
      </div>
      {timestamp ? (
        <span className="shrink-0 text-xs text-foreground-secondary">
          {timestamp}
        </span>
      ) : null}
    </>
  );

  if (animated) {
    return (
      <m.div className={classes} {...animationProps} {...motionSafeProps}>
        {content}
      </m.div>
    );
  }

  return (
    <div className={classes} {...props}>
      {content}
    </div>
  );
}
