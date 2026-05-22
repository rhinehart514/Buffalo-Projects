"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { MobileCommandBar, SidebarDock } from "@/components/sidebar-dock";
import { Button } from "@/components/ui-next";
import { AdaptiveNav } from "@/components/unified/AdaptiveNav";
import { useAuthStore } from "@/stores/authStore";

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, initialized, setMentorMode } = useAuthStore();
  const isEditor = pathname.startsWith("/edit/");
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!loading) {
      setTimedOut(false);
      return;
    }
    const t = setTimeout(() => setTimedOut(true), 10000);
    return () => clearTimeout(t);
  }, [loading]);

  // Activate mentor mode from URL param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "mentor" && user) {
      const timer = setTimeout(() => {
        setMentorMode(true);
        window.history.replaceState({}, "", pathname);
      }, 600);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pathname, user, setMentorMode]);

  // Auth guard — redirect unauthenticated users to sign in
  // Only redirect after auth has fully initialized (not during hydration)
  useEffect(() => {
    if (initialized && !loading && !user) {
      try {
        router.replace(`/signin?redirect=${encodeURIComponent(pathname)}`);
      } catch (_err) {
        // Suppress navigation error during unmount
      }
    }
  }, [user, loading, initialized, pathname, router]);

  // Show nothing while auth resolves or redirecting
  if (loading || !initialized) {
    return (
      <main
        id="main-content"
        className="flex min-h-dvh items-center justify-center"
      >
        {timedOut ? (
          <div className="text-center">
            <p className="text-sm text-foreground-secondary">
              Taking too long to load. Try refreshing.
            </p>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => window.location.reload()}
              className="mt-4"
            >
              Refresh
            </Button>
          </div>
        ) : (
          <div
            role="status"
            aria-label="Loading"
            className="size-6 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground"
          />
        )}
      </main>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div
          role="status"
          aria-label="Redirecting to sign in"
          className="size-6 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground"
        />
      </div>
    );
  }

  // Editor mode: AdaptiveNav renders its own floating pill — no sidebar
  if (isEditor) {
    return (
      <>
        <AdaptiveNav />
        <main id="main-content">{children}</main>
      </>
    );
  }

  // Standard authenticated mode: object navigation with the project workspace
  // as the center of gravity.
  return (
    <>
      <SidebarDock />
      <MobileCommandBar />
      <main id="main-content" className="min-h-dvh md:pl-72">
        {children}
      </main>
    </>
  );
}
