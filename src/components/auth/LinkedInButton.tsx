"use client";

import { useState } from "react";

import { Linkedin, Loader2 } from "@/icons";
import { cn } from "@/lib/utils";

/**
 * LinkedIn sign-in button — primary auth CTA.
 *
 * Per PAGES.md §3.4: glass-elevated fill, LinkedIn-blue border + soft glow.
 * Beats email/password through accent + size — never a large blue fill.
 *
 * Redirects to /api/auth/linkedin which starts the OAuth flow.
 */
export function LinkedInButton({
  label = "Continue with LinkedIn",
  className,
}: {
  label?: string;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);

  const handleClick = () => {
    setLoading(true);
    window.location.href = "/api/auth/linkedin";
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={cn(
        "relative flex h-11 w-full items-center justify-center gap-2.5",
        "rounded-button text-[14px] font-medium text-foreground",
        "bg-[rgba(255,255,255,0.05)] backdrop-blur-surface",
        "border border-[rgba(10,102,194,0.5)]",
        "shadow-[0_0_12px_rgba(10,102,194,0.15)]",
        "transition-all duration-200",
        "hover:border-[rgba(10,102,194,0.8)] hover:shadow-[0_0_18px_rgba(10,102,194,0.25)]",
        "active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(10,102,194,0.6)]",
        "disabled:opacity-60 disabled:cursor-not-allowed",
        className,
      )}
      aria-label={label}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-foreground-secondary" />
      ) : (
        <Linkedin
          className="h-4 w-4"
          style={{ color: "rgb(10,102,194)" }}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      )}
      <span>{loading ? "Connecting…" : label}</span>
    </button>
  );
}
