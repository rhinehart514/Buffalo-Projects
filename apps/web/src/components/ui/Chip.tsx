"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";

import { X } from "@/icons";
import { cn } from "@/lib/utils";

const tagVariants = cva(
  [
    "inline-flex items-center rounded-full border border-border bg-card font-medium leading-none whitespace-nowrap",
    "transition-[background-color,border-color,color,opacity,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      tone: {
        default: "text-foreground",
        muted: "text-foreground-secondary",
      },
      size: {
        sm: "h-7 gap-1.5 px-3 text-xs",
        md: "h-8 gap-2 px-3.5 text-[0.8125rem]",
        lg: "h-9 gap-2 px-4 text-sm",
      },
    },
    defaultVariants: {
      tone: "default",
      size: "md",
    },
  },
);

type TagVariants = VariantProps<typeof tagVariants>;

export interface TagProps extends ComponentProps<"span">, TagVariants {
  leadingVisual?: ReactNode;
}

/** A compact, non-interactive label. Use ToggleChip for selection. */
export function Tag({
  tone = "default",
  size = "md",
  leadingVisual,
  className,
  children,
  ...props
}: TagProps) {
  return (
    <span
      data-slot="tag"
      className={cn(tagVariants({ tone, size }), className)}
      {...props}
    >
      {leadingVisual ? (
        <span
          data-slot="tag-leading-visual"
          className="flex shrink-0 items-center justify-center"
        >
          {leadingVisual}
        </span>
      ) : null}
      {children}
    </span>
  );
}

export interface RemovableTagProps extends TagProps {
  onRemove: () => void;
  removeLabel?: string;
}

/** A tag with one explicit action: remove itself from the collection. */
export function RemovableTag({
  onRemove,
  removeLabel = "Remove",
  className,
  children,
  ...props
}: RemovableTagProps) {
  return (
    <Tag className={cn("pr-1.5", className)} {...props}>
      <span>{children}</span>
      <button
        type="button"
        data-slot="removable-tag-remove"
        onClick={onRemove}
        aria-label={removeLabel}
        className="focus-blue -mr-0.5 ml-0.5 flex shrink-0 items-center justify-center rounded-full p-0.5 text-current opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </Tag>
  );
}

export interface ToggleChipProps
  extends
    Omit<ComponentProps<typeof TogglePrimitive>, "className">,
    TagVariants {
  className?: string;
}

/** A two-state chip backed by Base UI Toggle semantics. */
export function ToggleChip({
  tone = "default",
  size = "md",
  type = "button",
  className,
  children,
  ...props
}: ToggleChipProps) {
  return (
    <TogglePrimitive
      data-slot="toggle-chip"
      type={type}
      className={cn(
        tagVariants({ tone, size }),
        "focus-blue cursor-pointer hover:border-border-hover hover:bg-accent pointer-coarse:min-h-11",
        "data-[pressed]:border-[var(--bp-border-signal)] data-[pressed]:bg-[var(--bp-signal-surface)] data-[pressed]:text-[var(--bp-signal-ink)] data-[pressed]:shadow-[inset_0_1px_0_var(--bp-surface-highlight)]",
        "data-[pressed]:hover:border-[var(--bp-signal-active)] data-[pressed]:hover:bg-[var(--bp-signal-surface)]",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </TogglePrimitive>
  );
}

export { tagVariants };
