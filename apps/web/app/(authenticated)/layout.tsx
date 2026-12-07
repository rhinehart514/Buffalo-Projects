"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { z } from "zod";

import { Providers } from "../providers";

import { Link } from "@/components/common/Link";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { profilesBetaGates } from "@/domain/profilesBeta";
import {
  type BuilderPresence,
  type OrganizationTeamAccess,
  builderProfileDecisionPending,
  builderProfileNeedsMaking,
  requiresBuilderProfile,
} from "@/lib/builderProfileGuard";
import { getIdToken } from "@/lib/http/getIdToken";
import { BetaScreen } from "@/profile/BetaScreen";
import { ensureOwnBuilder } from "@/profile/ensureBuilder";
import { LoadingScreen } from "@/profile/LoadingScreen";
import { Standby } from "@/profile/Standby";
import { useAuthStore } from "@/stores/authStore";
import { teamClient } from "@/teams/client";
import { betaAdmissionResponseSchema } from "@/waitlist/contracts";
import { WaitingScreen } from "@/waitlist/ui/WaitingScreen";

/** /app, /app/team, /app/settings, /app/import and one project: Home, which draws its own navigation. */
const PROFILE_SCREEN =
  /^\/app(?:\/(?:people|calls|settings|sources|today|portfolio|p\/[\w-]+|team(?:\/join\/[\w-]+)?|project\/[\w.-]+\/[\w.-]+))?\/?$/u;

/** Admin draws the site's sidebar from its own layout. */
const OWN_FRAME = /^\/admin(?:\/|$)/u;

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
  const gated = profilesBetaGates(pathname);
  const beta = useProfilesBeta(gated);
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
    if (initialized && !loading && !user && !gated) {
      try {
        const query = searchParams.toString();
        const destination = query ? `${pathname}?${query}` : pathname;
        router.replace(`/signin?redirect=${encodeURIComponent(destination)}`);
      } catch (_err) {
        // Suppress navigation error during unmount
      }
    }
  }, [user, loading, initialized, gated, pathname, router, searchParams]);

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
    if (gated) {
      const query = searchParams.toString();
      return (
        <BetaScreen
          signedIn={false}
          destination={query ? `${pathname}?${query}` : pathname}
        />
      );
    }
    return <LoadingScreen what="sign in" />;
  }

  if (gated && beta.state === "checking") {
    return <LoadingScreen />;
  }

  if (gated && beta.state === "closed") {
    return <BetaScreen signedIn />;
  }

  // A person waiting in line sees where they stand; the profile opens when
  // they are let in.
  if (gated && beta.state === "waiting") {
    return <WaitingScreen place={beta.place} />;
  }

  return (
    <BuilderProfileGate
      builder={builderPresence}
      emailVerified={user.emailVerified}
    >
      {/* The profile's own screens carry their own bar; they take the whole page. */}
      {PROFILE_SCREEN.test(pathname) || OWN_FRAME.test(pathname) ? (
        children
      ) : (
        <StandaloneFrame>{children}</StandaloneFrame>
      )}
    </BuilderProfileGate>
  );
}

/** The few signed-in pages outside the profile app (connecting a project) get a bare bar home. */
function StandaloneFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="flex h-14 items-center px-6">
        <Link href="/app" prefetch={false} aria-label="Buffalo Projects home">
          <BuffaloProjectsMark />
        </Link>
      </header>
      {children}
    </>
  );
}

/** Where a signed-in account stands with the beta: let in, waiting in line, or neither. */
type ProfilesBeta =
  | { readonly state: "checking" }
  | { readonly state: "admitted" }
  | { readonly state: "waiting"; readonly place: number | null }
  | { readonly state: "closed" };

/**
 * Read once per signed-in account whether it is in the profiles and
 * organizations beta, or waiting for it. A failed read keeps the beta closed.
 */
function useProfilesBeta(gated: boolean): ProfilesBeta {
  const uid = useAuthStore((state) => state.user?.uid);
  const [result, setResult] = useState<{
    uid: string;
    beta: Exclude<ProfilesBeta, { state: "checking" }>;
  } | null>(null);
  const settled = Boolean(uid && result?.uid === uid);

  useEffect(() => {
    if (!uid || !gated || settled) {
      return;
    }
    let active = true;
    void (async () => {
      let beta: Exclude<ProfilesBeta, { state: "checking" }> = {
        state: "closed",
      };
      try {
        const token = await getIdToken();
        if (token) {
          const response = await fetch("/api/account/beta", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          });
          if (response.ok) {
            const payload = betaAdmissionResponseSchema.safeParse(
              await response.json(),
            );
            if (payload.success && payload.data.admitted) {
              beta = { state: "admitted" };
            } else if (payload.success && payload.data.waiting) {
              beta = { state: "waiting", place: payload.data.place };
            }
          }
        }
      } catch {
        beta = { state: "closed" };
      }
      if (active) {
        setResult({ uid, beta });
      }
    })();
    return () => {
      active = false;
    };
  }, [uid, gated, settled]);

  if (!uid || !settled || !result) {
    return { state: "checking" };
  }
  return result.beta;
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
 * Personal workspace routes need a Builder. An account confirmed to have none
 * gets the minimal one made here, then the page opens; nothing sends it away
 * to set one up. A person on an Organization's team is not given one; Home
 * keeps its explicit "Add your profile" path for them.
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
  const organizationTeam = useOrganizationTeamAccess(emailVerified);
  const query = searchParams.toString();
  const destination = query ? `${pathname}?${query}` : pathname;
  const decision = { destination, builder, organizationTeam };
  const pending = builderProfileDecisionPending(decision);
  const making = useMadeBuilder(builderProfileNeedsMaking(decision));

  if (pending || making.state === "making") {
    return <LoadingScreen what="your projects" />;
  }
  if (making.state === "failed") {
    return (
      <LoadingScreen>
        <Standby
          status="error"
          what="your projects"
          detail="We couldn’t set them up."
          onRetry={making.retry}
        />
      </LoadingScreen>
    );
  }
  return children;
}

/** Makes the account's Builder once when `needed`, with a retry if it fails. */
function useMadeBuilder(needed: boolean): {
  readonly state: "idle" | "making" | "made" | "failed";
  readonly retry: () => void;
} {
  const [state, setState] = useState<"idle" | "making" | "made" | "failed">(
    "idle",
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!needed) {
      return undefined;
    }
    let active = true;
    setState("making");
    void ensureOwnBuilder()
      .catch(() => false)
      .then((made) => {
        if (active) {
          setState(made ? "made" : "failed");
        }
      });
    return () => {
      active = false;
    };
  }, [needed, attempt]);

  return {
    state: needed && state === "idle" ? "making" : state,
    retry: () => setAttempt((value) => value + 1),
  };
}

/**
 * Whether the account is on a Team that speaks for an Organization. An
 * unverified account cannot hold a grant yet, and a failed read counts as
 * being on one so a request error never forces onboarding.
 */
function useOrganizationTeamAccess(
  emailVerified: boolean,
): OrganizationTeamAccess {
  const uid = useAuthStore((state) => state.user?.uid);
  const [result, setResult] = useState<{
    uid: string;
    access: Exclude<OrganizationTeamAccess, "checking">;
  } | null>(null);
  const settled = Boolean(uid && result?.uid === uid);

  useEffect(() => {
    if (!uid || !emailVerified || settled) {
      return;
    }
    let active = true;
    void teamClient
      .mine()
      .then((teams) =>
        teams.some((team) => team.organizationId) ? "some" : "none",
      )
      .catch(() => "some" as const)
      .then((access) => {
        if (active) {
          setResult({ uid, access });
        }
      });
    return () => {
      active = false;
    };
  }, [uid, emailVerified, settled]);

  if (!emailVerified) {
    return "none";
  }
  return uid && result?.uid === uid ? result.access : "checking";
}
