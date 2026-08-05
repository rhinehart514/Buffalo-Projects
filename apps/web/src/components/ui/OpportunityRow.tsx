"use client";

import { m } from "framer-motion";
import { Bookmark, ChevronRight } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";

import { Button } from "./Button";
import { SkillChip } from "./Chip";
import { useRowEntrance } from "./rowMotion";

import { cn } from "@/lib/utils";

export interface OpportunityRowProps extends Omit<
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
  const classes = cn(
    "flex cursor-pointer items-center justify-between gap-4 rounded-card border border-border bg-transparent p-5",
    "transition-[background-color,border-color,opacity] duration-200 hover:border-border-hover",
    className,
  );
  const content = (
    <>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="truncate font-sans text-base font-semibold text-foreground">
          {title}
        </h4>
        <p className="text-sm text-foreground-secondary">{meta}</p>
        {tags.length > 0 ? (
          <div className="mt-1 flex flex-wrap gap-2">
            {tags.slice(0, 3).map((tag) => (
              <SkillChip key={tag} skill={tag} size="sm" />
            ))}
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {onSave ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(event) => {
              event.stopPropagation();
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
        ) : null}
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
        className={classes}
        onClick={onClick}
        {...animationProps}
        {...motionSafeProps}
      >
        {content}
      </m.div>
    );
  }

  return (
    <div className={classes} onClick={onClick} {...props}>
      {content}
    </div>
  );
}
