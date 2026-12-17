// Tag is the one compact label: a word or two on white with a hairline, never a pill.
// Toggle owns selection; StatusWord owns status.
"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { X } from "@/icons";
import { SourceMark, type SourceMarkName } from "@/icons/SourceMark";
import { cn } from "@/lib/utils";

export const tagVariants = cva("ui-tag", {
  variants: {
    tone: {
      /** Full ink on the quiet fill. */
      default: "",
      /** Muted ink, for a label that only qualifies its neighbour. */
      muted: "ui-tag-muted",
      success: "ui-tone-success",
      warning: "ui-tone-warning",
      danger: "ui-tone-danger",
    },
    /** `bare` drops the fill and keeps the ink. */
    fill: { solid: "", bare: "ui-tag-bare" },
    size: { sm: "ui-size-sm", md: "ui-size-sm", lg: "ui-size-md" },
  },
  defaultVariants: { tone: "default", fill: "solid", size: "md" },
});

interface TagProps
  extends
    Omit<ComponentProps<"span">, "color">,
    VariantProps<typeof tagVariants> {
  /** A source's mark before the words, such as GitHub's. */
  logo?: SourceMarkName;
  onRemove?: () => void;
  removeLabel?: string;
}

/** A compact label with an optional, explicitly named remove action. */
export function Tag({
  tone = "default",
  fill = "solid",
  size = "md",
  logo,
  onRemove,
  removeLabel = "Remove",
  className,
  children,
  ...props
}: TagProps) {
  return (
    <span
      data-slot="tag"
      data-tone={tone ?? "default"}
      className={cn(tagVariants({ tone, fill, size }), className)}
      {...props}
    >
      {logo ? <SourceMark source={logo} /> : null}
      {onRemove ? (
        <>
          <span>{children}</span>
          <button
            type="button"
            data-slot="tag-remove"
            onClick={onRemove}
            aria-label={removeLabel}
            className="focus-blue -mr-0.5 ml-0 flex shrink-0 items-center justify-center rounded-control p-6 text-current opacity-60 relative transition-opacity hover:opacity-100 focus-visible:opacity-100 pointer-coarse:after:absolute pointer-coarse:after:inset-[min(0px,calc((100%_-_44px)/2))]"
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
