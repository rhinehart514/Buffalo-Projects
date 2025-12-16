"use client";

/**
 * Design System v2 - ProjectCard Component
 * "Effortless Premium" - The business card for projects
 *
 * This is the most important card type. Represents user's work.
 */

import { motion } from "framer-motion";
import Link from "next/link";
import React, { forwardRef, useMemo } from "react";

import { durationSeconds, easing } from "../../tokens";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ProjectStatus = "live" | "draft" | "in_progress" | "attention";

export interface ProjectCardProps {
  /** Project ID or code */
  id: string;
  /** Project name */
  name: string;
  /** Short description */
  description?: string;
  /** Cover image URL */
  coverImage?: string;
  /** Project status */
  status?: ProjectStatus;
  /** Tags */
  tags?: string[];
  /** Link to the project */
  href?: string;
  /** Click handler (alternative to href) */
  onClick?: () => void;
  /** Additional actions */
  actions?: React.ReactNode;
  /** Custom className */
  className?: string;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS DOT COLORS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const statusColors: Record<ProjectStatus, string> = {
  live: "bg-[#10B981]", // Success green
  draft: "bg-[#525252]", // Tertiary gray
  in_progress: "bg-[#0070F3]", // Buffalo blue
  attention: "bg-[#F59E0B]", // Warning amber
};

const statusLabels: Record<ProjectStatus, string> = {
  live: "Published",
  draft: "Draft",
  in_progress: "In Progress",
  attention: "Needs Attention",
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

function GeneratedGradient({ name }: { name: string }) {
  const hue = useMemo(() => stringToHue(name), [name]);
  const gradient = `linear-gradient(135deg, hsl(${hue}, 60%, 15%) 0%, hsl(${(hue + 30) % 360}, 50%, 10%) 100%)`;

  return <div className="absolute inset-0" style={{ background: gradient }} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROJECT CARD COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const ProjectCard = forwardRef<HTMLDivElement, ProjectCardProps>(
  (
    {
      // id is used for key purposes but not directly in render
      name,
      description,
      coverImage,
      status = "draft",
      tags = [],
      href,
      onClick,
      actions,
      className,
    },
    ref,
  ) => {
    const CardWrapper = href ? Link : "div";
    const wrapperProps = href
      ? { href }
      : onClick
        ? { onClick, role: "button", tabIndex: 0 }
        : {};

    return (
      <motion.div
        ref={ref}
        className={cn(
          // Base card styles
          "relative overflow-hidden",
          "bg-[#0A0A0A]",
          "border border-[rgba(255,255,255,0.06)]",
          "rounded-xl",
          // Interactive
          "cursor-pointer",
          "transition-colors duration-150",
          "hover:border-[rgba(255,255,255,0.1)]",
          // Focus states for keyboard navigation - users feel CONFIDENT
          "focus-visible:outline-none",
          "focus-visible:ring-2 focus-visible:ring-[#0070F3]",
          "focus-visible:ring-offset-2 focus-visible:ring-offset-black",
          className,
        )}
        whileHover={{
          y: -2,
          transition: {
            duration: durationSeconds.standard,
            ease: easing.default,
          },
        }}
        whileTap={{
          scale: 0.98,
          transition: { duration: durationSeconds.micro },
        }}
      >
        <CardWrapper {...(wrapperProps as any)} className="block">
          {/* Cover Image Area - 16:9 aspect ratio */}
          <div className="relative aspect-video overflow-hidden bg-[#0A0A0A]">
            {coverImage ? (
              <img
                src={coverImage}
                alt={name}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <GeneratedGradient name={name} />
            )}
          </div>

          {/* Content Area */}
          <div className="p-4">
            {/* Title Row - Name + Status */}
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3 className="text-base font-semibold text-white truncate flex-1">
                {name}
              </h3>
              {/* Status Dot - with pulse for attention status */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span
                  className={cn(
                    "w-2 h-2 rounded-full",
                    statusColors[status],
                    // Pulse animation for attention status - draws user's eye
                    status === "attention" && "animate-pulse",
                  )}
                  title={statusLabels[status]}
                />
              </div>
            </div>

            {/* Description */}
            {description && (
              <p className="text-sm text-[#A3A3A3] line-clamp-1 mb-3">
                {description}
              </p>
            )}

            {/* Footer - Tags + Actions */}
            <div className="flex items-center justify-between">
              {/* Tags */}
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                {tags.slice(0, 2).map((tag) => (
                  <span key={tag} className="text-xs text-[#525252] truncate">
                    #{tag}
                  </span>
                ))}
              </div>

              {/* Actions */}
              {actions && (
                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {actions}
                </div>
              )}
            </div>
          </div>
        </CardWrapper>
      </motion.div>
    );
  },
);

ProjectCard.displayName = "ProjectCard";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROJECT CARD SKELETON
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function ProjectCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "bg-[#0A0A0A]",
        "border border-[rgba(255,255,255,0.06)]",
        "rounded-xl",
        "overflow-hidden",
        className,
      )}
    >
      {/* Cover skeleton */}
      <div className="aspect-video bg-gradient-to-r from-[#0A0A0A] via-[#1A1A1A] to-[#0A0A0A] animate-shimmer" />

      {/* Content skeleton */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-32 bg-[#1A1A1A] rounded animate-pulse" />
          <div className="h-2 w-2 bg-[#1A1A1A] rounded-full animate-pulse" />
        </div>
        <div className="h-4 w-48 bg-[#1A1A1A] rounded animate-pulse" />
        <div className="flex gap-2">
          <div className="h-3 w-12 bg-[#1A1A1A] rounded animate-pulse" />
          <div className="h-3 w-16 bg-[#1A1A1A] rounded animate-pulse" />
        </div>
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CREATE PROJECT CARD (+ button style)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface CreateProjectCardProps {
  onClick: () => void;
  className?: string;
}

export function CreateProjectCard({
  onClick,
  className,
}: CreateProjectCardProps) {
  return (
    <motion.button
      onClick={onClick}
      className={cn(
        // Match project card dimensions
        "relative overflow-hidden",
        "bg-[#0A0A0A]",
        "border border-dashed border-[rgba(255,255,255,0.1)]",
        "rounded-xl",
        "cursor-pointer",
        "transition-colors duration-150",
        "hover:border-[rgba(255,255,255,0.2)]",
        "hover:bg-[rgba(255,255,255,0.02)]",
        "flex flex-col items-center justify-center",
        "min-h-[200px]",
        // Focus states
        "focus-visible:outline-none",
        "focus-visible:ring-2 focus-visible:ring-[#0070F3]",
        "focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        className,
      )}
      whileHover={{
        y: -2,
        transition: {
          duration: durationSeconds.standard,
          ease: easing.default,
        },
      }}
      whileTap={{
        scale: 0.98,
        transition: { duration: durationSeconds.micro },
      }}
    >
      <div className="flex flex-col items-center gap-2 text-[#525252]">
        <div className="w-10 h-10 rounded-full border border-[rgba(255,255,255,0.1)] flex items-center justify-center">
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 4v16m8-8H4"
            />
          </svg>
        </div>
        <span className="text-sm font-medium">New Project</span>
      </div>
    </motion.button>
  );
}
