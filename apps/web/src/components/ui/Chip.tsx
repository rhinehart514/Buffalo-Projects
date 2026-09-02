/**
 * Chip - interactive token for tags and filter selection.
 *
 * Chip is the *interactive* half of the Badge/Chip boundary: it selects,
 * filters, or dismisses. Non-interactive labels and counts
 * are `Badge`; status pills are `StatusTag`.
 *
 * - `selected` is the chip's primary state (Read.cv / Langdock pattern):
 *   a subtle blue fill, the single rationed accent for "active / chosen".
 * - Interactive chips render as a real `<button>` with `aria-pressed`.
 * - Motion is calm: color/border only, no transform. The
 *   former framer scale entrance is removed.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { X } from "@/icons";
import { cn } from "@/lib/utils";

export const chipVariants = cva(
  [
    "inline-flex items-center rounded-full border border-border bg-card font-medium leading-none whitespace-nowrap",
    "transition-[background-color,border-color,color,opacity,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default: "text-foreground",
        status: "text-foreground-secondary",
      },
      size: {
        sm: "h-6 gap-1.5 px-2.5 text-xs",
        md: "h-7 gap-1.5 px-3 text-xs",
        lg: "h-8 gap-2 px-3.5 text-sm",
      },
      interactive: {
        true: "focus-blue cursor-pointer hover:border-border-hover hover:bg-accent pointer-coarse:min-h-11",
        false: "",
      },
      selected: {
        true: "border-[var(--bp-border-signal)] bg-[var(--bp-signal-surface)] text-[var(--bp-signal-ink)] shadow-[inset_0_1px_0_var(--bp-surface-highlight)]",
        false: "",
      },
    },
    compoundVariants: [
      {
        selected: true,
        interactive: true,
        className:
          "hover:border-[var(--bp-signal-active)] hover:bg-[var(--bp-signal-surface)] active:bg-[var(--bp-signal-surface)]",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "md",
      interactive: false,
      selected: false,
    },
  },
);

type ChipVariant = NonNullable<VariantProps<typeof chipVariants>["variant"]>;
type ChipSize = NonNullable<VariantProps<typeof chipVariants>["size"]>;

interface ChipProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd"
> {
  variant?: ChipVariant;
  size?: ChipSize;
  icon?: ReactNode;
  /** Render with blue selected fill + `aria-pressed`. Implies interactive. */
  selected?: boolean;
  /** Force button semantics + hover affordance. Auto-on when selectable/clickable. */
  interactive?: boolean;
  dismissible?: boolean;
  onDismiss?: () => void;
  /** @deprecated no-op — chips no longer animate (calm motion, §1). */
  animated?: boolean;
}

export function Chip({
  variant = "default",
  size = "md",
  icon,
  selected,
  interactive,
  dismissible = false,
  onDismiss,
  animated: _animated,
  className,
  children,
  onClick,
  type,
  ...props
}: ChipProps) {
  // Selectable/clickable chips become real buttons — but a dismissible chip
  // keeps a nested X button, so it must stay a span (no button-in-button).
  const isInteractive =
    interactive ?? (selected !== undefined || typeof onClick === "function");
  const asButton = isInteractive && !dismissible;
  const Component = asButton ? "button" : "span";

  return (
    <Component
      data-slot="chip"
      data-interactive={isInteractive || undefined}
      data-selected={selected || undefined}
      type={asButton ? (type ?? "button") : undefined}
      aria-pressed={asButton && selected !== undefined ? selected : undefined}
      onClick={onClick}
      className={cn(
        chipVariants({ variant, size, interactive: isInteractive, selected }),
        className,
      )}
      {...props}
    >
      {icon && (
        <span className="flex shrink-0 items-center justify-center">
          {icon}
        </span>
      )}
      <span>{children}</span>
      {dismissible && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Remove"
          // Touch ergonomics: the glyph stays compact, but a
          // coarse pointer gets a ≥44px tap target via min-size on touch.
          className="focus-blue -mr-1 ml-0.5 flex shrink-0 items-center justify-center rounded-full p-0.5 text-current opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </Component>
  );
}

interface TagChipProps extends Omit<ChipProps, "variant" | "dismissible"> {
  tag: string;
  onRemove?: () => void;
}

export function TagChip({ tag, onRemove, className, ...props }: TagChipProps) {
  return (
    <Chip
      variant="default"
      dismissible={!!onRemove}
      onDismiss={onRemove}
      className={className}
      {...props}
    >
      {tag}
    </Chip>
  );
}
