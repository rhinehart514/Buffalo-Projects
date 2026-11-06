"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Linkedin } from "@/icons";
import { authReturnPath } from "@/lib/authReturnPath";
import { cn } from "@/lib/utils";

/** Starts LinkedIn OAuth through /api/auth/linkedin. */
export function LinkedInButton({
  label = "Continue with LinkedIn",
  className,
  returnTo,
}: {
  label?: string;
  className?: string;
  returnTo?: string | null;
}) {
  const [loading, setLoading] = useState(false);

  const handleClick = () => {
    setLoading(true);
    const destination = authReturnPath(returnTo);
    window.location.href = destination
      ? `/api/auth/linkedin?redirect=${encodeURIComponent(destination)}`
      : "/api/auth/linkedin";
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="lg"
      status={loading ? "pending" : undefined}
      onClick={handleClick}
      disabled={loading}
      className={cn(
        "h-11 w-full border-border bg-muted/45 text-[14px] font-medium text-foreground hover:border-border-hover focus-visible:border-border-hover",
        className,
      )}
      aria-label={label}
    >
      <Linkedin
        className="size-4 text-foreground-secondary"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      {loading ? "Connecting..." : label}
    </Button>
  );
}
