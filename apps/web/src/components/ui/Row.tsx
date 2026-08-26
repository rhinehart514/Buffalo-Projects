/** One flush list item with calm and dense registers. */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

export type RowTone =
  | "neutral"
  | "success"
  | "warning"
  | "destructive"
  | "info";

export const rowVariants = cva(
  "group/row flex min-w-0 transition-[background-color,border-color,box-shadow,transform] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] last:border-b-0 motion-reduce:transform-none motion-reduce:transition-none",
  {
    variants: {
      register: {
        calm: "items-start gap-3 px-3 py-3",
        dense: "items-start gap-3 border-b border-border px-3 py-3.5",
      },
      interactive: {
        true: "bp-hover-surface cursor-pointer",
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
  leading?: ReactNode;
  id?: ReactNode;
  title?: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  chips?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  tone?: RowTone;
}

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
      {leading ? (
        <span className="mt-0.5 flex shrink-0 items-center justify-center">
          {leading}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        {eyebrow || chips ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {eyebrow ? <span className="eyebrow-strong">{eyebrow}</span> : null}
            {chips}
          </div>
        ) : null}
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
            {description ? (
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-foreground-secondary">
                {description}
              </p>
            ) : null}
          </div>
          {meta ? (
            <div className="shrink-0 text-right text-xs text-foreground-secondary">
              {meta}
            </div>
          ) : null}
        </div>
        {children ? <div className="mt-3">{children}</div> : null}
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </div>
  );
}
