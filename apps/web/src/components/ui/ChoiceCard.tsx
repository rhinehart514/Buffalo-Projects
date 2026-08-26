"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface ChoiceCardProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "title"
> {
  selected?: boolean;
  title: ReactNode;
  description?: ReactNode;
  indicatorPosition?: "start" | "end";
  indicatorVariant?: "radio" | "checkbox";
}

/** A selectable option with its label, description, and indicator in one control. */
export function ChoiceCard({
  selected = false,
  title,
  description,
  indicatorPosition = "start",
  indicatorVariant = "radio",
  type = "button",
  className,
  children,
  ...props
}: ChoiceCardProps) {
  const indicator = (
    <span
      aria-hidden
      className={cn(
        "mt-1 flex shrink-0 items-center justify-center border transition-colors",
        indicatorVariant === "checkbox"
          ? "size-4 rounded"
          : "size-3 rounded-full",
        selected
          ? "border-foreground bg-foreground"
          : "border-foreground-secondary",
        indicatorPosition === "end" && "mt-0",
      )}
    >
      {selected && indicatorVariant === "checkbox" ? (
        <span className="size-1.5 rounded-sm bg-background" />
      ) : null}
    </span>
  );

  return (
    <button
      data-slot="choice-card"
      data-selected={selected || undefined}
      type={type}
      className={cn(
        "bp-hover-surface flex w-full rounded-panel border px-4 py-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transform-none motion-reduce:transition-none",
        "focus-blue",
        indicatorPosition === "end"
          ? "items-center justify-between gap-3"
          : "items-start gap-3",
        selected
          ? "border-success/45 bg-transparent text-foreground"
          : "border-border bg-transparent text-foreground-secondary hover:border-border-hover hover:text-foreground",
        className,
      )}
      {...props}
    >
      {indicatorPosition === "start" ? indicator : null}
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold text-foreground">
          {title}
        </span>
        {description ? (
          <span className="mt-0.5 block text-[13px] leading-5 text-foreground-secondary">
            {description}
          </span>
        ) : null}
        {children}
      </span>
      {indicatorPosition === "end" ? indicator : null}
    </button>
  );
}
