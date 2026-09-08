"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Providers } from "../providers";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { Button } from "@/components/ui/Button";
import { ManagedResourcesProvider } from "@/components/workspace/ManagedResources";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { useAuthStore } from "@/stores/authStore";

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Providers>
      <div className="bp-system min-h-dvh font-sans" data-material="workspace">
        <AuthenticatedSurface>{children}</AuthenticatedSurface>
      </div>
    </Providers>
  );
}

function AuthenticatedSurface({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const initialized = useAuthStore((state) => state.initialized);
  const setMentorMode = useAuthStore((state) => state.setMentorMode);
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
        const query = searchParams.toString();
        const destination = query ? `${pathname}?${query}` : pathname;
        if (
          /^\/manage\/organizations\/[^/]+\/invitation$/.test(pathname) &&
          window.location.hash
        ) {
          sessionStorage.setItem(
            `organization-invitation:${destination}`,
            window.location.hash.slice(1),
          );
        }
        router.replace(`/signin?redirect=${encodeURIComponent(destination)}`);
      } catch (_err) {
        // Suppress navigation error during unmount
      }
    }
  }, [user, loading, initialized, pathname, router, searchParams]);

  // Show nothing while auth resolves or redirecting
  if (loading || !initialized) {
    return (
      <main
        id="main-content"
        className="flex min-h-dvh items-center justify-center bg-background px-6 text-foreground"
        aria-busy="true"
      >
        {timedOut ? (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <p role="alert" className="text-sm text-foreground-secondary">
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
          <p role="status" className="text-sm text-foreground-secondary">
            Loading your work…
          </p>
        )}
      </main>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6 font-sans text-foreground">
        <p role="status" className="text-sm text-foreground-secondary">
          Opening sign in…
        </p>
      </div>
    );
  }

  // Resource access remains grant-based; the shared shell requires no Builder.
  const inManagement =
    pathname === "/manage" || pathname.startsWith("/manage/");
  return (
    <ManagedResourcesProvider>
      <WorkspaceShell>
        {inManagement && !user.emailVerified ? (
          <div className="mx-auto max-w-xl px-6 py-16">
            <EmailVerificationPrompt
              email={user.email}
              onVerified={() => router.refresh()}
            />
          </div>
        ) : (
          children
        )}
      </WorkspaceShell>
    </ManagedResourcesProvider>
  );
}
