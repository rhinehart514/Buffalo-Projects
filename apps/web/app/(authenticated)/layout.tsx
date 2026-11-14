"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { z } from "zod";

import { Providers } from "../providers";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import {
  ManagedResourcesProvider,
  useManagedResources,
} from "@/components/workspace/ManagedResources";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import {
  type BuilderPresence,
  type ManagedAccess,
  builderProfileDecisionPending,
  builderProfileRedirect,
  requiresBuilderProfile,
} from "@/lib/builderProfileGuard";
import { getIdToken } from "@/lib/http/getIdToken";
import { requiresVerifiedResourceAccess } from "@/lib/resourceAccessRedirect";
import { LoadingScreen } from "@/profile/LoadingScreen";
import { Standby } from "@/profile/parts";
import { useAuthStore } from "@/stores/authStore";

/** Only presence is read; the workspace loads the Builder itself. */
/** /app, /app/team, /app/settings, /app/import and one project: Home, which draws its own navigation. */
const PROFILE_SCREEN =
  /^\/app(?:\/(?:people|calls|settings|import|team(?:\/join\/[\w-]+)?|project\/[\w.-]+\/[\w.-]+))?\/?$/u;

const builderReadSchema = z.object({ builder: z.unknown().optional() });

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Providers>
      <div className="bp-system min-h-dvh font-sans" data-material="workspace">
        {/* The surface reads search params; without a boundary every
            statically rendered workspace page fails the production build. */}
        <Suspense fallback={<LoadingScreen />}>
          <AuthenticatedSurface>{children}</AuthenticatedSurface>
        </Suspense>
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
  const [timedOut, setTimedOut] = useState(false);
  const builderPresence = useBuilderPresence(pathname);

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

  if (loading || !initialized) {
    return timedOut ? (
      <LoadingScreen>
        <Standby
          status="error"
          what="your work"
          detail="Taking too long."
          onRetry={() => window.location.reload()}
        />
      </LoadingScreen>
    ) : (
      <LoadingScreen />
    );
  }

  if (!user) {
    return <LoadingScreen what="sign in" />;
  }

  // Resource access remains grant-based; the shared shell requires no Builder.
  const requiresVerification = requiresVerifiedResourceAccess(pathname);
  return (
    <ManagedResourcesProvider>
      <BuilderProfileGate
        builder={builderPresence}
        emailVerified={user.emailVerified}
      >
        {/* The profile's own screens carry their own bar; they take the whole page. */}
        {PROFILE_SCREEN.test(pathname) ? (
          children
        ) : (
          <WorkspaceShell>
            {requiresVerification && !user.emailVerified ? (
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
        )}
      </BuilderProfileGate>
    </ManagedResourcesProvider>
  );
}

/**
 * Read once per signed-in account whether a Builder exists. The layout
 * persists across workspace navigations, so this costs one request per
 * session, and only when a personal workspace route is opened.
 */
function useBuilderPresence(pathname: string): BuilderPresence {
  const uid = useAuthStore((state) => state.user?.uid);
  const knownHandle = useAuthStore((state) => state.builderHandle);
  const [result, setResult] = useState<{
    uid: string;
    presence: Exclude<BuilderPresence, "checking">;
  } | null>(null);
  const needed = requiresBuilderProfile(pathname);
  const settled = Boolean(uid && result?.uid === uid);

  useEffect(() => {
    if (!uid || !needed || knownHandle || settled) {
      return;
    }
    let active = true;
    void (async () => {
      let presence: Exclude<BuilderPresence, "checking"> = "unknown";
      try {
        const token = await getIdToken();
        if (token) {
          const response = await fetch("/api/builder", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          });
          if (response.ok) {
            const payload = builderReadSchema.safeParse(await response.json());
            presence = !payload.success
              ? "unknown"
              : payload.data.builder
                ? "present"
                : "absent";
          }
        }
      } catch {
        presence = "unknown";
      }
      if (active) {
        setResult({ uid, presence });
      }
    })();
    return () => {
      active = false;
    };
  }, [uid, needed, knownHandle, settled]);

  if (knownHandle) {
    return "present";
  }
  if (uid && result?.uid === uid) {
    return result.presence;
  }
  return needed ? "checking" : "unknown";
}

/**
 * Personal workspace routes open Builder onboarding for an account with no
 * Builder. Stewards of an Organization, Space, or cohort are not forced;
 * Home keeps its explicit "Add your builder profile" path for them.
 */
function BuilderProfileGate({
  builder,
  emailVerified,
  children,
}: {
  builder: BuilderPresence;
  emailVerified: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const resources = useManagedResources();
  const query = searchParams.toString();
  const destination = query ? `${pathname}?${query}` : pathname;
  // Managed resources load only for verified identities; an unverified
  // account cannot hold a stewardship grant yet. A failed resource read
  // counts as stewardship so a request error never forces onboarding.
  const managed: ManagedAccess = !emailVerified
    ? "none"
    : resources.status === "loading"
      ? "checking"
      : resources.status === "error" || resources.resources.length > 0
        ? "some"
        : "none";
  const decision = { destination, builder, managed };
  const redirectTo = builderProfileRedirect(decision);
  const pending = builderProfileDecisionPending(decision);

  useEffect(() => {
    if (redirectTo) {
      router.replace(redirectTo);
    }
  }, [redirectTo, router]);

  if (pending || redirectTo) {
    return <LoadingScreen what={redirectTo ? "your profile" : "your work"} />;
  }
  return children;
}
