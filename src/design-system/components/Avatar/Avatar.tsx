"use client";

/**
 * Design System v2 - Avatar Component
 * "Effortless Premium" - People have presence
 *
 * For user avatars, team member displays, and profile images.
 * Generates pleasing gradients when no image is available.
 */

import { motion } from "framer-motion";
import React, { useMemo, useState } from "react";

import { durationSeconds } from "../../tokens";

import { cn } from "@/lib/utils";


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

export interface AvatarProps {
  /** Image source */
  src?: string | null;
  /** Alt text / Name for fallback */
  name?: string;
  /** Size */
  size?: AvatarSize;
  /** Show online status indicator */
  status?: "online" | "offline" | "away" | "busy";
  /** Make it a link */
  href?: string;
  /** Click handler */
  onClick?: () => void;
  /** Custom className */
  className?: string;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SIZE STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const sizeStyles: Record<AvatarSize, string> = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
  xl: "w-16 h-16 text-lg",
  "2xl": "w-20 h-20 text-xl",
};

const statusSizes: Record<AvatarSize, string> = {
  xs: "w-1.5 h-1.5 border",
  sm: "w-2 h-2 border",
  md: "w-2.5 h-2.5 border-2",
  lg: "w-3 h-3 border-2",
  xl: "w-4 h-4 border-2",
  "2xl": "w-5 h-5 border-2",
};

const statusPositions: Record<AvatarSize, string> = {
  xs: "bottom-0 right-0",
  sm: "bottom-0 right-0",
  md: "bottom-0 right-0",
  lg: "bottom-0.5 right-0.5",
  xl: "bottom-1 right-1",
  "2xl": "bottom-1 right-1",
};

const statusColors = {
  online: "bg-[#10B981]",
  offline: "bg-[#525252]",
  away: "bg-[#F59E0B]",
  busy: "bg-[#EF4444]",
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GENERATE GRADIENT FROM NAME
// Deterministic - same name always produces same gradient
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function stringToHue(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % 360;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "??";
  }
  const first = parts[0] ?? "";
  if (parts.length === 1) {
    return first.slice(0, 2).toUpperCase();
  }
  const last = parts[parts.length - 1] ?? "";
  return ((first[0] ?? "") + (last[0] ?? "")).toUpperCase();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AVATAR COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function Avatar({
  src,
  name = "User",
  size = "md",
  status,
  href,
  onClick,
  className,
}: AvatarProps) {
  const [imageError, setImageError] = useState(false);
  const showFallback = !src || imageError;

  const hue = useMemo(() => stringToHue(name), [name]);
  const initials = useMemo(() => getInitials(name), [name]);
  const gradient = `linear-gradient(135deg, hsl(${hue}, 50%, 30%) 0%, hsl(${(hue + 40) % 360}, 40%, 20%) 100%)`;

  const isInteractive = href || onClick;

  const avatarContent = (
    <div className="relative">
      <motion.div
        className={cn(
          // Base
          "relative rounded-full overflow-hidden",
          "flex items-center justify-center",
          "font-medium text-white",
          "ring-0 ring-[rgba(255,255,255,0.1)]",
          // Size
          sizeStyles[size],
          // Interactive
          isInteractive && [
            "cursor-pointer",
            "transition-shadow duration-150",
            "hover:ring-2",
          ],
          className,
        )}
        whileHover={isInteractive ? { scale: 1.05 } : undefined}
        whileTap={isInteractive ? { scale: 0.95 } : undefined}
        transition={{ duration: durationSeconds.micro }}
        onClick={onClick}
      >
        {showFallback ? (
          // Fallback with gradient + initials
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: gradient }}
          >
            {initials}
          </div>
        ) : (
          // Image
          <img
            src={src}
            alt={name}
            className="absolute inset-0 w-full h-full object-cover"
            onError={() => setImageError(true)}
          />
        )}
      </motion.div>

      {/* Status Indicator */}
      {status && (
        <span
          className={cn(
            "absolute rounded-full",
            "border-[#0A0A0A]",
            statusSizes[size],
            statusPositions[size],
            statusColors[status],
          )}
        />
      )}
    </div>
  );

  if (href) {
    return (
      <a href={href} className="inline-block">
        {avatarContent}
      </a>
    );
  }

  return avatarContent;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AVATAR GROUP - Stacked avatars
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface AvatarGroupProps {
  /** Avatar props array */
  avatars: Array<Pick<AvatarProps, "src" | "name" | "href">>;
  /** Size for all avatars */
  size?: AvatarSize;
  /** Max avatars to show before "+N" */
  max?: number;
  /** Overlap amount */
  spacing?: "tight" | "normal" | "loose";
  /** Custom className */
  className?: string;
}

const spacingStyles = {
  tight: "-space-x-3",
  normal: "-space-x-2",
  loose: "-space-x-1",
};

export function AvatarGroup({
  avatars,
  size = "md",
  max = 4,
  spacing = "normal",
  className,
}: AvatarGroupProps) {
  const visibleAvatars = avatars.slice(0, max);
  const remainingCount = avatars.length - max;

  return (
    <div className={cn("flex items-center", spacingStyles[spacing], className)}>
      {visibleAvatars.map((avatar, index) => (
        <div
          key={avatar.name || index}
          className="relative ring-2 ring-[#0A0A0A] rounded-full"
          style={{ zIndex: visibleAvatars.length - index }}
        >
          <Avatar {...avatar} size={size} />
        </div>
      ))}
      {remainingCount > 0 && (
        <div
          className={cn(
            "relative flex items-center justify-center",
            "rounded-full",
            "bg-[#1A1A1A]",
            "text-[#A3A3A3]",
            "font-medium",
            "ring-2 ring-[#0A0A0A]",
            sizeStyles[size],
          )}
          style={{ zIndex: 0 }}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AVATAR WITH NAME - Avatar + text label
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface AvatarWithNameProps extends AvatarProps {
  /** Secondary text under the name */
  subtitle?: string;
  /** Text alignment */
  align?: "left" | "right";
}

export function AvatarWithName({
  subtitle,
  align = "left",
  ...avatarProps
}: AvatarWithNameProps) {
  const { name = "User", size = "md" } = avatarProps;

  return (
    <div
      className={cn(
        "flex items-center gap-3",
        align === "right" && "flex-row-reverse",
      )}
    >
      <Avatar {...avatarProps} />
      <div className={cn(align === "right" && "text-right")}>
        <div
          className={cn(
            "font-medium text-white",
            size === "xs" && "text-xs",
            size === "sm" && "text-sm",
            (size === "md" || size === "lg") && "text-sm",
            (size === "xl" || size === "2xl") && "text-base",
          )}
        >
          {name}
        </div>
        {subtitle && (
          <div
            className={cn(
              "text-[#525252]",
              size === "xs" && "text-[10px]",
              size === "sm" && "text-xs",
              (size === "md" || size === "lg") && "text-xs",
              (size === "xl" || size === "2xl") && "text-sm",
            )}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
