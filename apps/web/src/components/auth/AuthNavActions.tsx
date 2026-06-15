"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * The right-side actions for the auth-shell header. Reflects auth state: a
 * signed-in visitor gets "Open workspace" (never the "Sign in / Show your work"
 * pair that misreports their state). Mounted-gated to avoid an SSR/client flash
 * before the auth store hydrates.
 */
export function AuthNavActions() {
  const { user, initialized } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isAuthenticated = mounted && initialized && !!user;

  if (isAuthenticated) {
    return (
      <Button asChild size="sm" className="buffalo-nav-action">
        <Link href="/app">Open workspace</Link>
      </Button>
    );
  }

  return (
    <>
      <Link
        href="/signin"
        className={`hidden text-sm text-foreground-secondary transition-colors hover:text-foreground sm:inline-flex ${focusRing}`}
      >
        Sign in
      </Link>
      <Button asChild size="sm" className="buffalo-nav-action">
        <Link href="/join">
          <span className="sm:hidden">Start</span>
          <span className="hidden sm:inline">Show your work</span>
        </Link>
      </Button>
    </>
  );
}
