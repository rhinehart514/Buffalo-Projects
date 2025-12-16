"use client";

/**
 * Design System v2 - DashboardLayout
 * "Effortless Premium" - The frame disappears, content shines
 *
 * Key principles:
 * - Maximum breathing room
 * - Progressive disclosure (filters appear at 5+ items)
 * - Projects are the hero, not the interface
 */

import { motion } from "framer-motion";
import React from "react";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PAGE WRAPPER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DashboardLayoutProps {
  children: React.ReactNode;
  /** Maximum width: 'default' = 1280px, 'wide' = 1440px, 'full' = no max */
  maxWidth?: "default" | "wide" | "full";
  /** Custom className */
  className?: string;
}

const maxWidthClasses = {
  default: "max-w-7xl",
  wide: "max-w-[1440px]",
  full: "max-w-none",
};

export function DashboardLayout({
  children,
  maxWidth = "default",
  className,
}: DashboardLayoutProps) {
  return (
    <div
      className={cn(
        "w-full mx-auto px-4 sm:px-6 lg:px-8",
        "py-6 sm:py-8",
        maxWidthClasses[maxWidth],
        className,
      )}
    >
      {children}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PAGE HEADER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface PageHeaderProps {
  /** Main title */
  title: string;
  /** Subtitle/description */
  subtitle?: string;
  /** Right-side actions */
  actions?: React.ReactNode;
  /** Whether to animate in */
  animate?: boolean;
  /** Custom className */
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  animate = true,
  className,
}: PageHeaderProps) {
  const Wrapper = animate ? motion.div : "div";
  const wrapperProps = animate
    ? {
        initial: { opacity: 0, y: -10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.3 },
      }
    : {};

  return (
    <Wrapper
      {...wrapperProps}
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8",
        className,
      )}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-white tracking-tight">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-[#A3A3A3]">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </Wrapper>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTENT GRID (with optional sidebar)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ContentGridProps {
  children: React.ReactNode;
  /** Optional sidebar content (right side) */
  sidebar?: React.ReactNode;
  /** Sidebar width */
  sidebarWidth?: "narrow" | "default" | "wide";
  /** Reverse order on mobile (sidebar first) */
  sidebarFirst?: boolean;
  /** Custom className */
  className?: string;
}

const sidebarWidths = {
  narrow: "lg:w-64",
  default: "lg:w-80",
  wide: "lg:w-96",
};

export function ContentGrid({
  children,
  sidebar,
  sidebarWidth = "default",
  sidebarFirst = false,
  className,
}: ContentGridProps) {
  if (!sidebar) {
    return <div className={cn("w-full", className)}>{children}</div>;
  }

  return (
    <div
      className={cn(
        "grid gap-6 lg:gap-8",
        sidebar ? "lg:grid-cols-[1fr_auto]" : "",
        sidebarFirst && "lg:grid-cols-[auto_1fr]",
        className,
      )}
    >
      {sidebarFirst && (
        <aside
          className={cn(
            "order-2 lg:order-1",
            "lg:sticky lg:top-24 lg:self-start",
            sidebarWidths[sidebarWidth],
          )}
        >
          {sidebar}
        </aside>
      )}
      <main className={cn(sidebarFirst ? "order-1 lg:order-2" : "order-1")}>
        {children}
      </main>
      {!sidebarFirst && (
        <aside
          className={cn(
            "order-2",
            "lg:sticky lg:top-24 lg:self-start",
            sidebarWidths[sidebarWidth],
          )}
        >
          {sidebar}
        </aside>
      )}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROJECT GRID
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ProjectGridProps {
  children: React.ReactNode;
  /** Number of columns (responsive) */
  columns?: 2 | 3 | 4;
  /** Custom className */
  className?: string;
}

const columnClasses = {
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
};

export function ProjectGrid({
  children,
  columns = 3,
  className,
}: ProjectGridProps) {
  return (
    <div className={cn("grid gap-4", columnClasses[columns], className)}>
      {children}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SECTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface SectionProps {
  children: React.ReactNode;
  /** Section title */
  title?: string;
  /** Section description */
  description?: string;
  /** Right-side actions */
  actions?: React.ReactNode;
  /** Spacing to previous section */
  spacing?: "sm" | "md" | "lg";
  /** Custom className */
  className?: string;
}

const spacingClasses = {
  sm: "mt-6",
  md: "mt-8",
  lg: "mt-12",
};

export function Section({
  children,
  title,
  description,
  actions,
  spacing = "md",
  className,
}: SectionProps) {
  return (
    <section className={cn(spacingClasses[spacing], "first:mt-0", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between mb-4">
          {title && (
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white">{title}</h2>
              {description && (
                <p className="text-sm text-[#525252]">{description}</p>
              )}
            </div>
          )}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SIDEBAR CARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface SidebarCardProps {
  children: React.ReactNode;
  /** Card title */
  title?: string;
  /** Custom className */
  className?: string;
}

export function SidebarCard({ children, title, className }: SidebarCardProps) {
  return (
    <div
      className={cn(
        "bg-[#0A0A0A] border border-[rgba(255,255,255,0.06)] rounded-xl p-4",
        className,
      )}
    >
      {title && (
        <h3 className="text-sm font-semibold text-white mb-4">{title}</h3>
      )}
      {children}
    </div>
  );
}
