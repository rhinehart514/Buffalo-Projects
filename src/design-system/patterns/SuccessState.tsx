"use client";

/**
 * Design System v2 - SuccessState Pattern
 * "Effortless Premium" - Celebrate the output, not the UI
 */

import { motion } from "framer-motion";
import React from "react";


import { Button } from "../components/Button";
import { spring } from "../tokens";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANIMATED CHECKMARK
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function AnimatedCheckmark({ className }: { className?: string }) {
  return (
    <motion.div
      className={cn(
        "flex items-center justify-center",
        "w-16 h-16 rounded-full",
        "bg-[#10B981]",
        className,
      )}
      initial={{ scale: 0, rotate: -180 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={spring.bouncy}
    >
      <motion.svg
        className="w-8 h-8 text-white"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: 0.2, duration: 0.4, ease: "easeOut" }}
      >
        <motion.path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={3}
          d="M5 13l4 4L19 7"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.3, duration: 0.4 }}
        />
      </motion.svg>
    </motion.div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUCCESS STATE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface SuccessStateProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  children?: React.ReactNode;
  className?: string;
}

export function SuccessState({
  title,
  description,
  action,
  secondaryAction,
  children,
  className,
}: SuccessStateProps) {
  return (
    <motion.div
      className={cn(
        "flex flex-col items-center justify-center",
        "text-center",
        "py-12 px-6",
        className,
      )}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Animated Checkmark */}
      <AnimatedCheckmark className="mb-6" />

      {/* Title */}
      <motion.h3
        className="text-xl font-semibold text-white mb-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.3 }}
      >
        {title}
      </motion.h3>

      {/* Description */}
      {description && (
        <motion.p
          className="text-sm text-[#A3A3A3] max-w-md mb-6"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.3 }}
        >
          {description}
        </motion.p>
      )}

      {/* Children (e.g., URL copy box) */}
      {children && (
        <motion.div
          className="mb-6 w-full max-w-md"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.3 }}
        >
          {children}
        </motion.div>
      )}

      {/* Actions */}
      {(action || secondaryAction) && (
        <motion.div
          className="flex flex-col sm:flex-row items-center gap-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.3 }}
        >
          {action && <Button onClick={action.onClick}>{action.label}</Button>}
          {secondaryAction && (
            <Button variant="ghost" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PUBLISH SUCCESS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface PublishSuccessProps {
  projectUrl: string;
  onCopy: () => void;
  onDone: () => void;
  onShare?: (platform: "twitter" | "linkedin") => void;
}

export function PublishSuccess({
  projectUrl,
  onCopy,
  onDone,
  onShare,
}: PublishSuccessProps) {
  return (
    <SuccessState
      title="Your project is live!"
      description="Share your professional project page with anyone."
      action={{
        label: "Done",
        onClick: onDone,
      }}
    >
      {/* URL Copy Box */}
      <div className="flex items-center gap-2 w-full">
        <div className="flex-1 bg-[#0A0A0A] border border-[rgba(255,255,255,0.06)] rounded-lg px-4 py-2.5">
          <motion.span
            className="text-sm text-[#A3A3A3] font-mono truncate block"
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: "auto" }}
            transition={{ delay: 0.5, duration: 0.4 }}
          >
            {projectUrl}
          </motion.span>
        </div>
        <Button variant="secondary" onClick={onCopy}>
          Copy
        </Button>
      </div>

      {/* Share buttons */}
      {onShare && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <span className="text-xs text-[#525252]">Share on:</span>
          <button
            onClick={() => onShare("twitter")}
            className="text-[#525252] hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </button>
          <button
            onClick={() => onShare("linkedin")}
            className="text-[#525252] hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
            </svg>
          </button>
        </div>
      )}
    </SuccessState>
  );
}
