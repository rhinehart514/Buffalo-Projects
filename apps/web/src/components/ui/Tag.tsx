// Tag uses ui-tag and optional removal; Badge uses ui-badge tones and Toggle owns selection.
"use client";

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

interface TagProps
  extends ComponentProps<"span">, VariantProps<typeof tagVariants> {
  leadingVisual?: ReactNode;
  onRemove?: () => void;
  removeLabel?: string;
}

/** A compact label with an optional, explicitly named remove action. */
export function Tag({
  tone = "default",
  size = "md",
  leadingVisual,
  onRemove,
  removeLabel = "Remove",
  className,
  children,
  ...props
}: TagProps) {
  return (
    <span
      data-slot="tag"
      className={cn(tagVariants({ tone, size }), onRemove && "pr-6", className)}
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
      {onRemove ? (
        <>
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
        </>
      ) : (
        children
      )}
    </span>
  );
}
