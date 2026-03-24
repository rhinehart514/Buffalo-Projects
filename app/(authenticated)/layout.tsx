"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { AdaptiveNav } from "@/components/unified/AdaptiveNav";
import { useAuthStore } from "@/stores/authStore";

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, initialized } = useAuthStore();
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

  // Auth guard — redirect unauthenticated users to sign in
  // Only redirect after auth has fully initialized (not during hydration)
  useEffect(() => {
    if (initialized && !loading && !user) {
      try {
        router.replace(`/signin?redirect=${encodeURIComponent(pathname)}`);
      } catch {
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
            <p className="text-sm text-muted-foreground">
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

  // Editor mode: AdaptiveNav renders its own floating pill
  if (isEditor) {
    return (
      <>
        <AdaptiveNav />
        <main id="main-content">{children}</main>
      </>
    );
  }

  // Standard mode: nav bar + content
  return (
    <div className="min-h-screen bg-black">
      <AdaptiveNav />
      <main id="main-content">{children}</main>
    </div>
  );
}
