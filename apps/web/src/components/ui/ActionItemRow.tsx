"use client";

import { m } from "framer-motion";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { useRowEntrance } from "./rowMotion";

import { cn } from "@/lib/utils";

export interface ActionItemRowProps extends Omit<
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
  const animationProps = useRowEntrance(animated);
  const classes = cn(
    "bp-hover-surface flex w-full items-center gap-3 rounded-card border border-transparent px-4 py-3.5 text-left hover:bg-muted/30",
    completed && "opacity-50",
    className,
  );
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
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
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
        {description ? (
          <span className="text-xs text-foreground-secondary">
            {description}
          </span>
        ) : null}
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
        className={cn(classes, "active:bg-muted/50")}
        {...animationProps}
        {...motionSafeProps}
      >
        {content}
      </m.button>
    );
  }

  return (
    <button className={classes} {...props}>
      {content}
    </button>
  );
}
