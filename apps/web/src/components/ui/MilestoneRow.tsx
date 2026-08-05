"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef } from "react";

import { useRowEntrance } from "./rowMotion";

import { cn } from "@/lib/utils";

export interface MilestoneRowProps extends Omit<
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
  const classes = cn(
    "flex items-start gap-3 border-b border-border px-4 py-3.5",
    className,
  );
  const content = (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground-secondary">
        {week}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium text-foreground">{shipped}</span>
        {learned ? (
          <span className="text-xs text-foreground-secondary">{learned}</span>
        ) : null}
      </div>
      {date ? (
        <span className="shrink-0 text-xs text-foreground-secondary">
          {date}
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
