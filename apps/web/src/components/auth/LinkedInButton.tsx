"use client";

import { useState } from "react";

import { Button } from "@/components/ui-next";
import { Linkedin } from "@/icons";
import { cn } from "@/lib/utils";

/**
 * LinkedIn sign-in button — primary auth CTA.
 *
 * Per docs/product/PAGES.md §3.4: glass-elevated fill, LinkedIn-blue border + soft glow.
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
    <Button
      type="button"
      variant="secondary"
      size="xl"
      block
      isLoading={loading}
      leftIcon={
        <Linkedin
          className="h-4 w-4 text-info"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      }
      onClick={handleClick}
      disabled={loading}
      className={cn(
        "h-11 border-glass-border bg-glass-fill text-[14px] font-medium text-foreground hover:border-glass-border-hover focus-visible:border-glass-border-hover",
        className,
      )}
      aria-label={label}
    >
      {loading ? "Connecting..." : label}
    </Button>
  );
}
