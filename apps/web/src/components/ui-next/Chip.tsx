/**
 * Chip - compact labels for skills, tags, avatars, and tool context.
 */

"use client";

import { m } from "framer-motion";
import { X } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type ChipVariant = "default" | "skill" | "avatar" | "status";
type ChipSize = "sm" | "md" | "lg";

interface ChipProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd"
> {
  variant?: ChipVariant;
  size?: ChipSize;
  icon?: ReactNode;
  avatar?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  animated?: boolean;
}

const VARIANT_STYLES: Record<ChipVariant, string> = {
  default: `
    bg-transparent
    border border-border
    text-foreground
  `,
  skill: `
    bg-transparent
    border border-border
    text-foreground
  `,
  avatar: `
    bg-transparent
    border border-border
    text-foreground
  `,
  status: `
    bg-transparent
    border border-border
    text-foreground-secondary
  `,
};

const SIZE_STYLES: Record<ChipSize, string> = {
  sm: "h-7 px-2.5 text-xs gap-1.5",
  md: "h-9 px-3.5 text-sm gap-2",
  lg: "h-10 px-4 text-sm gap-2",
};

export function Chip({
  variant = "default",
  size = "md",
  icon,
  avatar,
  dismissible = false,
  onDismiss,
  animated = false,
  className,
  children,
  ...props
}: ChipProps) {
  const Component = animated ? m.span : "span";

  const animationProps = animated
    ? {
        initial: { opacity: 0, scale: 0.9 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.9 },
        transition: ANIMATIONS.enter.transition,
      }
    : {};

  return (
    <Component
      className={cn(
        "inline-flex items-center rounded-full",
        "font-medium transition-[background-color,border-color,color,opacity,transform] duration-150",
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        variant === "avatar" && "pl-1",
        className,
      )}
      {...animationProps}
      {...props}
    >
      {avatar && (
        <div
          className={cn(
            "rounded-full bg-muted/45 bg-cover bg-center",
            size === "sm" && "size-5",
            size === "md" && "size-7",
            size === "lg" && "size-8",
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
