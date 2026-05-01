"use client";

import { AnimatePresence, m } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { SidebarDock } from "@/components/sidebar-dock";
import { AdaptiveNav } from "@/components/unified/AdaptiveNav";
import { slideUp, smoothTransition } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";

function PageTransition({
  children,
  pathname,
}: {
  children: ReactNode;
  pathname: string;
}) {
  return (
    <AnimatePresence mode="wait">
      <m.div
        key={pathname}
        variants={slideUp}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={smoothTransition}
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}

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
  if (loading || !initialized || !user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        {timedOut ? (
          <div className="text-center">
            <p className="text-sm text-foreground-secondary">
              Taking too long to load. Try refreshing.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-foreground hover:brightness-110 transition-all"
            >
              Refresh
            </button>
          </div>
        ) : (
          <div
            role="status"
            aria-label="Loading"
            className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary"
          />
        )}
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

  // Standard authenticated mode: floating dock + content
  return (
    <>
      <SidebarDock />
      <main id="main-content" className="min-h-dvh">
        <PageTransition pathname={pathname}>{children}</PageTransition>
      </main>
    </>
  );
}
