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
    bg-glass-fill
    border border-glass-border
    shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)]
  `,
  elevated: `
    bg-glass-fill-elevated
    border border-glass-border-hover
    shadow-[0_8px_40px_rgba(0,0,0,0.15),inset_0_1px_0_rgba(255,255,255,0.04)]
  `,
  accent: `
    bg-glass-fill-elevated
    border border-glass-accent-border
    shadow-[0_8px_40px_hsl(var(--glow-accent)),inset_0_1px_0_hsl(var(--glow-accent))]
  `,
  stat: `
    bg-glass-fill-strong
    border border-glass-border-strong
    shadow-[0_6px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.04)]
  `,
  row: `
    bg-glass-fill/50
    border border-glass-border/50
  `,
  session: `
    bg-glass-fill-strong
    border border-primary/15
    shadow-[0_8px_40px_hsl(var(--glow-accent)),inset_0_1px_0_hsl(var(--glow-accent))]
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
  hover:bg-glass-fill-elevated
  hover:border-glass-border-hover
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
        "relative backdrop-blur-surface",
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
        <span className="text-sm font-normal text-foreground-secondary">
          {label}
        </span>
        {icon && <span className="text-foreground-secondary">{icon}</span>}
      </div>
      <div className="flex items-end gap-2">
        <span className="font-sans text-4xl font-bold text-foreground">
          {value}
        </span>
      </div>
      {(change || subtitle) && (
        <div className="flex items-center gap-1.5 text-xs">
          {change && (
            <span
              className={cn(
                "font-medium",
                change.positive ? "text-success" : "text-destructive",
              )}
            >
              {change.value}
            </span>
          )}
          {subtitle && (
            <span className="text-foreground-secondary">{subtitle}</span>
          )}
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
          <h3 className="font-sans text-base font-semibold text-foreground">
            {title}
          </h3>
          {subtitle && (
            <p className="text-sm text-foreground-secondary">{subtitle}</p>
          )}
        </div>
        {meta && (
          <span className="text-xs font-medium text-primary">{meta}</span>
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
      <p className="text-base leading-relaxed text-foreground">
        &ldquo;{quote}&rdquo;
      </p>
      <div className="flex items-center gap-3">
        {avatar ? (
          <div
            className="h-9 w-9 rounded-full bg-glass-fill-elevated bg-cover bg-center"
            style={{ backgroundImage: `url(${avatar})` }}
          />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-glass-fill-elevated text-sm font-medium text-foreground-secondary">
            {author.charAt(0)}
          </div>
        )}
        <div className="flex flex-col">
          <span className="text-sm font-medium text-foreground">{author}</span>
          {role && (
            <span className="text-xs text-foreground-secondary">{role}</span>
          )}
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
    live: "bg-success",
    building: "bg-primary",
    archived: "bg-foreground-secondary",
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
          className="h-40 w-full rounded-xl bg-glass-fill bg-cover bg-center"
          style={{ backgroundImage: `url(${image})` }}
        />
      )}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="font-sans text-base font-semibold text-foreground">
            {title}
          </h3>
          {status && (
            <span
              className={cn("h-2 w-2 rounded-full", statusColors[status])}
            />
          )}
        </div>
        {description && (
          <p className="text-sm leading-relaxed text-foreground-secondary line-clamp-2">
            {description}
          </p>
        )}
      </div>
      {tags && tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-primary-subtle px-2.5 py-1 text-xs text-primary"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
