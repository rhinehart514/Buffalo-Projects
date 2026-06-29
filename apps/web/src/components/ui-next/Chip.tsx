/**
 * Chip - interactive token for skills, tags, avatars, and filter selection.
 *
 * Chip is the *interactive* half of the Badge/Chip boundary (PRIMITIVES.md
 * §2): it selects, filters, or dismisses. Non-interactive labels and counts
 * are `Badge`; status pills are `StatusTag`.
 *
 * - `selected` is the chip's primary state (Read.cv / Langdock pattern):
 *   a subtle blue fill, the single rationed accent for "active / chosen".
 * - Interactive chips render as a real `<button>` with `aria-pressed`.
 * - Motion is calm: color/border only, no transform (DESIGN.md / §1). The
 *   former framer scale entrance is removed.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

export const chipVariants = cva(
  [
    // Glass register (design POV): the pill sits in faint glass — `glass-surface`
    // supplies the ~2-5% white fill, hairline border, and inset top-highlight
    // sheen, so we never re-roll raw bg/blur/border/shadow here. It inherits the
    // high-contrast / e-ink scope overrides for free (PRIMITIVES.md).
    "glass-surface inline-flex items-center rounded-full font-medium leading-none whitespace-nowrap",
    "transition-[background-color,border-color,color,box-shadow,opacity] duration-150",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default: "text-foreground",
        skill: "text-foreground",
        avatar: "text-foreground",
        status: "text-foreground-secondary",
      },
      size: {
        sm: "h-6 gap-1.5 px-2.5 text-xs",
        md: "h-7 gap-1.5 px-3 text-xs",
        lg: "h-8 gap-2 px-3.5 text-sm",
      },
      interactive: {
        // Hover lifts the glass border toward its hover token + a faint fill bump.
        true: "focus-blue cursor-pointer hover:border-[hsl(var(--glass-border-hover))] hover:bg-foreground/[0.04]",
        false: "",
      },
      // Selected is the chip's primary state — the one rationed blue accent,
      // carried as LIGHT not flat fill: a faint blue wash, a brightened blue
      // hairline, and a soft outer blue glow (the design-POV "blue as light").
      selected: {
        true: "border-success/45 bg-success/10 text-success shadow-[0_0_0_1px_hsl(var(--success)/0.25),0_0_16px_hsl(var(--success-glow))]",
        false: "",
      },
    },
    compoundVariants: [
      { variant: "avatar", className: "pl-1" },
      {
        selected: true,
        interactive: true,
        className: "hover:border-success/60 hover:bg-success/15",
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
  avatar?: string;
  /** Render with blue selected fill + `aria-pressed`. Implies interactive. */
  selected?: boolean;
  /** Force button semantics + hover affordance. Auto-on when selectable/clickable. */
  interactive?: boolean;
  dismissible?: boolean;
  onDismiss?: () => void;
  /** @deprecated no-op — chips no longer animate (calm motion, §1). */
  animated?: boolean;
}

const AVATAR_SIZES: Record<ChipSize, string> = {
  sm: "size-4",
  md: "size-5",
  lg: "size-6",
};

export function Chip({
  variant = "default",
  size = "md",
  icon,
  avatar,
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
      type={asButton ? (type ?? "button") : undefined}
      aria-pressed={asButton && selected !== undefined ? selected : undefined}
      onClick={onClick}
      className={cn(
        chipVariants({ variant, size, interactive: isInteractive, selected }),
        className,
      )}
      {...props}
    >
      {avatar && (
        <span
          className={cn(
            "rounded-full bg-muted/45 bg-cover bg-center",
            AVATAR_SIZES[size],
          )}
          style={{ backgroundImage: `url(${avatar})` }}
        />
      )}
      {icon && !avatar && (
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
          // Touch ergonomics (STACK.md §0): the glyph stays compact, but a
          // coarse pointer gets a ≥44px tap target via min-size on touch.
          className="focus-blue -mr-1 ml-0.5 flex shrink-0 items-center justify-center rounded-full p-0.5 text-current opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </Component>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SKILL CHIP — neutral-tinted for skills/technologies
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface SkillChipProps extends Omit<ChipProps, "variant"> {
  skill: string;
}

export function SkillChip({
  skill,
  icon,
  className,
  ...props
}: SkillChipProps) {
  return (
    <Chip variant="skill" icon={icon} className={className} {...props}>
      {skill}
    </Chip>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TAG CHIP — for general tags with dismiss option
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AVATAR CHIP — chip with avatar image
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface AvatarChipProps extends Omit<ChipProps, "variant" | "avatar"> {
  name: string;
  avatarUrl?: string;
}

export function AvatarChip({
  name,
  avatarUrl,
  className,
  ...props
}: AvatarChipProps) {
  return (
    <Chip variant="avatar" avatar={avatarUrl} className={className} {...props}>
      {name}
    </Chip>
  );
}
