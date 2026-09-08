"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { authReturnPath } from "@/lib/authReturnPath";
import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * The right-side actions for the auth-shell header. Reflects auth state: a
 * signed-in visitor gets "Your work". Mounted-gated to avoid an
 * SSR/client flash before the auth store hydrates.
 */
export function AuthNavActions() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isAuthenticated = mounted && initialized && !!user;
  const isJoin = pathname.startsWith("/join");
  const isSignIn = pathname.startsWith("/signin");
  const redirect = authReturnPath(searchParams.get("redirect"));
  const signInHref = redirect
    ? `/signin?redirect=${encodeURIComponent(redirect)}`
    : "/signin";

  if (isAuthenticated) {
    return (
      <ButtonLink render={<Link href="/app" />} size="sm">
        Your work
      </ButtonLink>
    );
  }

  return (
    <>
      {!isSignIn ? (
        <Link
          href={signInHref}
          className={`bp-hover-link ${isJoin ? "inline-flex" : "hidden sm:inline-flex"} text-sm text-foreground-secondary hover:text-foreground ${focusRing}`}
        >
          Sign in
        </Link>
      ) : null}
      <ButtonLink render={<Link href="/" />} size="sm" variant="secondary">
        Explore the map
      </ButtonLink>
    </>
  );
}
