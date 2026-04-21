/**
 * Chip - Buffalo Design System
 * Tag, Skill, Avatar chips from .pen design kit
 * Glass fill, rounded pill shapes, subtle borders
 */

"use client";

import { m } from "framer-motion";
import { X } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type ChipVariant = "default" | "skill" | "avatar" | "status";
type ChipSize = "sm" | "md" | "lg";

interface ChipProps
  extends Omit<
    ComponentPropsWithoutRef<"span">,
    | "onDrag"
    | "onDragStart"
    | "onDragEnd"
    | "onAnimationStart"
    | "onAnimationEnd"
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
    bg-[rgba(255,255,255,0.024)]
    border border-[rgba(255,255,255,0.063)]
    text-[#EAEDF3]
  `,
  skill: `
    bg-[rgba(59,130,246,0.06)]
    border border-[rgba(59,130,246,0.125)]
    text-[#3B82F6]
  `,
  avatar: `
    bg-[rgba(255,255,255,0.024)]
    border border-[rgba(255,255,255,0.063)]
    text-[#EAEDF3]
  `,
  status: `
    bg-[rgba(255,255,255,0.024)]
    border border-[rgba(255,255,255,0.063)]
    text-[#8B8FA5]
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
  animated = true,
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
        transition: ANIMATIONS.transition.butter,
      }
    : {};

  return (
    <Component
      className={cn(
        "inline-flex items-center rounded-full backdrop-blur-[32px]",
        "font-medium transition-all duration-150",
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
            "rounded-full bg-[rgba(255,255,255,0.06)] bg-cover bg-center",
            size === "sm" && "h-5 w-5",
            size === "md" && "h-7 w-7",
            size === "lg" && "h-8 w-8",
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
          className="ml-0.5 flex shrink-0 items-center justify-center rounded-full p-0.5 text-current opacity-60 transition-opacity hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </Component>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SKILL CHIP — blue-tinted for skills/technologies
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
