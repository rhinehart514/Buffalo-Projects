"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";

import { X } from "@/icons";
import { cn } from "@/lib/utils";

const tagVariants = cva("ui-tag h-auto p-6", {
  variants: {
    tone: { default: "", muted: "ui-text-muted" },
    size: { sm: "ui-size-sm", md: "ui-size-sm", lg: "ui-size-md" },
  },
  defaultVariants: { tone: "default", size: "md" },
});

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
    <Tag className={cn("pr-6", className)} {...props}>
      <span>{children}</span>
      <button
        type="button"
        data-slot="removable-tag-remove"
        onClick={onRemove}
        aria-label={removeLabel}
        className="focus-blue -mr-0.5 ml-0 flex shrink-0 items-center justify-center rounded-control p-6 text-current opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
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
      className={cn(tagVariants({ tone, size }), "ui-selection", className)}
      {...props}
    >
      {children}
    </TogglePrimitive>
  );
}

export { tagVariants };
