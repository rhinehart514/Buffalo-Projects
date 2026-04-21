/**
 * GlassCard - Buffalo Design System
 * Dark glassmorphism cards from .pen design kit
 * Translucent fills, backdrop blur, subtle borders
 */

"use client";

import { m } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type GlassCardVariant =
  | "default"
  | "elevated"
  | "accent"
  | "stat"
  | "row"
  | "session";

type GlassCardSize = "sm" | "md" | "lg";

interface GlassCardProps
  extends Omit<
    ComponentPropsWithoutRef<"div">,
    "onDrag" | "onDragStart" | "onDragEnd"
  > {
  variant?: GlassCardVariant;
  size?: GlassCardSize;
  interactive?: boolean;
  animated?: boolean;
}

const VARIANT_STYLES: Record<GlassCardVariant, string> = {
  default: `
    bg-[rgba(255,255,255,0.024)]
    border border-[rgba(255,255,255,0.063)]
    shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)]
  `,
  elevated: `
    bg-[rgba(255,255,255,0.04)]
    border border-[rgba(255,255,255,0.075)]
    shadow-[0_8px_40px_rgba(0,0,0,0.15),inset_0_1px_0_rgba(255,255,255,0.04)]
  `,
  accent: `
    bg-[rgba(255,255,255,0.04)]
    border border-[rgba(59,130,246,0.094)]
    shadow-[0_8px_40px_rgba(59,130,246,0.05),inset_0_1px_0_rgba(59,130,246,0.06)]
  `,
  stat: `
    bg-[rgba(255,255,255,0.05)]
    border border-[rgba(255,255,255,0.094)]
    shadow-[0_6px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.04)]
  `,
  row: `
    bg-[rgba(255,255,255,0.02)]
    border border-[rgba(255,255,255,0.032)]
  `,
  session: `
    bg-[rgba(255,255,255,0.05)]
    border border-[rgba(59,130,246,0.15)]
    shadow-[0_8px_40px_rgba(59,130,246,0.08),inset_0_1px_0_rgba(59,130,246,0.08)]
  `,
};

const SIZE_STYLES: Record<GlassCardSize, string> = {
  sm: "p-4 rounded-xl",
  md: "p-6 rounded-2xl",
  lg: "p-7 rounded-2xl",
};

const INTERACTIVE_STYLES = `
  cursor-pointer
  transition-all duration-200
  hover:bg-[rgba(255,255,255,0.04)]
  hover:border-[rgba(255,255,255,0.1)]
  hover:shadow-[0_12px_48px_rgba(0,0,0,0.15),inset_0_1px_0_rgba(255,255,255,0.05)]
`;

export function GlassCard({
  variant = "default",
  size = "md",
  interactive = false,
  animated = true,
  className,
  children,
  ...props
}: GlassCardProps) {
  const Component = animated ? m.div : "div";

  const animationProps = animated
    ? {
        initial: { opacity: 0, y: 12 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: "-50px" },
        transition: ANIMATIONS.transition.butter,
        ...(interactive && {
          whileHover: { y: -2, scale: 1.005 },
          whileTap: { scale: 0.995 },
        }),
      }
    : {};

  return (
    // @ts-expect-error - Framer Motion types conflict
    <Component
      className={cn(
        "relative backdrop-blur-[56px]",
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        interactive && INTERACTIVE_STYLES,
        className,
      )}
      {...animationProps}
      {...props}
    >
      {children}
    </Component>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STAT CARD — for dashboard stats
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface StatCardProps extends Omit<GlassCardProps, "variant" | "size"> {
  label: string;
  value: string | number;
  change?: { value: string; positive?: boolean };
  subtitle?: string;
  icon?: ReactNode;
}

export function StatCard({
  label,
  value,
  change,
  subtitle,
  icon,
  className,
  ...props
}: StatCardProps) {
  return (
    <GlassCard
      variant="stat"
      size="lg"
      className={cn("flex flex-col gap-3.5", className)}
      {...props}
    >
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-normal text-[#8B8FA5]">{label}</span>
        {icon && <span className="text-[#5C6078]">{icon}</span>}
      </div>
      <div className="flex items-end gap-2">
        <span className="font-[Geist] text-4xl font-bold text-[#EAEDF3]">
          {value}
        </span>
      </div>
      {(change || subtitle) && (
        <div className="flex items-center gap-1.5 text-xs">
          {change && (
            <span
              className={cn(
                "font-medium",
                change.positive ? "text-[#5CB85C]" : "text-[#E85D5D]",
              )}
            >
              {change.value}
            </span>
          )}
          {subtitle && <span className="text-[#5C6078]">{subtitle}</span>}
        </div>
      )}
    </GlassCard>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SESSION CARD — for cohort/session info
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface SessionCardProps extends Omit<GlassCardProps, "variant"> {
  title: string;
  subtitle?: string;
  meta?: string;
  action?: ReactNode;
}

export function SessionCard({
  title,
  subtitle,
  meta,
  action,
  className,
  children,
  ...props
}: SessionCardProps) {
  return (
    <GlassCard
      variant="session"
      size="lg"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <h3 className="font-[Geist] text-base font-semibold text-[#EAEDF3]">
            {title}
          </h3>
          {subtitle && <p className="text-sm text-[#8B8FA5]">{subtitle}</p>}
        </div>
        {meta && (
          <span className="text-xs font-medium text-[#3B82F6]">{meta}</span>
        )}
      </div>
      {children}
      {action && <div className="mt-auto pt-2">{action}</div>}
    </GlassCard>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VOUCH CARD — for endorsements
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface VouchCardProps extends Omit<GlassCardProps, "variant"> {
  quote: string;
  author: string;
  role?: string;
  avatar?: string;
}

export function VouchCard({
  quote,
  author,
  role,
  avatar,
  className,
  ...props
}: VouchCardProps) {
  return (
    <GlassCard
      variant="default"
      size="lg"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      <p className="text-[15px] leading-relaxed text-[#EAEDF3]">
        &ldquo;{quote}&rdquo;
      </p>
      <div className="flex items-center gap-3">
        {avatar ? (
          <div
            className="h-9 w-9 rounded-full bg-[rgba(255,255,255,0.06)] bg-cover bg-center"
            style={{ backgroundImage: `url(${avatar})` }}
          />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(255,255,255,0.06)] text-sm font-medium text-[#8B8FA5]">
            {author.charAt(0)}
          </div>
        )}
        <div className="flex flex-col">
          <span className="text-sm font-medium text-[#EAEDF3]">{author}</span>
          {role && <span className="text-xs text-[#5C6078]">{role}</span>}
        </div>
      </div>
    </GlassCard>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROJECT CARD — for project display
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ProjectCardProps extends Omit<GlassCardProps, "variant"> {
  title: string;
  description?: string;
  image?: string;
  tags?: string[];
  status?: "live" | "building" | "archived";
}

export function ProjectCard({
  title,
  description,
  image,
  tags,
  status,
  className,
  ...props
}: ProjectCardProps) {
  const statusColors = {
    live: "bg-[#5CB85C]",
    building: "bg-[#3B82F6]",
    archived: "bg-[#5C6078]",
  };

  return (
    <GlassCard
      variant="default"
      size="md"
      interactive
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      {image && (
        <div
          className="h-40 w-full rounded-xl bg-[rgba(255,255,255,0.02)] bg-cover bg-center"
          style={{ backgroundImage: `url(${image})` }}
        />
      )}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="font-[Geist] text-base font-semibold text-[#EAEDF3]">
            {title}
          </h3>
          {status && (
            <span
              className={cn("h-2 w-2 rounded-full", statusColors[status])}
            />
          )}
        </div>
        {description && (
          <p className="text-sm leading-relaxed text-[#8B8FA5] line-clamp-2">
            {description}
          </p>
        )}
      </div>
      {tags && tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-[rgba(59,130,246,0.06)] px-2.5 py-1 text-xs text-[#3B82F6]"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
