"use client";

import { getAuth, signInWithCustomToken } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import { LinkedInClaimForm } from "./LinkedInClaimForm";

import { AuthHeader, AuthTextLink } from "@/components/auth/FocusShell";
import { type HandleStatus } from "@/components/auth/HandleInput";
import { FormPage } from "@/components/patterns/FormPage";
import { say } from "@/components/patterns/Say/say";
import { Loader2 } from "@/icons";
import { authReturnPath } from "@/lib/authReturnPath";
import { suggestHandle } from "@/lib/handle";
import AnalyticsService from "@/services/analyticsService";
import { auth } from "@/services/firebaseAuthClient";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

interface BuilderProfile {
  handle?: string;
  name?: string;
  avatarUrl?: string;
  email?: string;
}

function LinkedInCompleteInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destination = authReturnPath(searchParams.get("redirect")) ?? "/app";
  const user = useAuthStore((state) => state.user);
  const [error, setError] = useState<string | null>(null);
  const [tokenExchangeDone, setTokenExchangeDone] = useState(false);
  const [profile, setProfile] = useState<BuilderProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [submitting, setSubmitting] = useState(false);

  // The HTTP-only callback cookie keeps the custom token out of the redirect URL.
  useEffect(() => {
    const firebaseAuth = auth;
    if (!firebaseAuth) {
      setError("Authentication is not configured.");
      return;
    }
    void fetch("/api/auth/linkedin/complete", { method: "POST" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("LinkedIn sign-in handoff is missing or expired");
        }
        return (await response.json()) as { customToken: string };
      })
      .then(({ customToken }) =>
        signInWithCustomToken(firebaseAuth, customToken),
      )
      .then(({ user }) => {
        AnalyticsService.signedIn("linkedin", user);
        return fetch("/api/auth/session", { method: "POST" });
      })
      .then(() => setTokenExchangeDone(true))
      .catch((err: Error) => {
        logger.error("LinkedIn sign-in completion failed:", err);
        setError("Unable to sign in. Try again.");
      });
  }, []);

  useEffect(() => {
    if (!tokenExchangeDone || !user) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          setProfileLoading(false);
          return;
        }
        const res = await fetch("/api/builder/me", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (cancelled) {
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { builder: BuilderProfile | null };
          if (data.builder?.handle) {
            router.replace(destination);
            return;
          }
          setProfile(data.builder ?? null);
          setName(data.builder?.name ?? user.displayName ?? "");
        } else {
          setName(user.displayName ?? "");
        }
      } catch (err) {
        logger.error("Failed to load builder profile:", err);
        setName(user.displayName ?? "");
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [destination, router, tokenExchangeDone, user]);

  const suggestions = useMemo(() => {
    const source = name || user?.displayName || "";
    if (!source) {
      return [];
    }
    const parts = source.trim().toLowerCase().split(/\s+/);
    const first = parts[0] ?? "";
    const last = parts[parts.length - 1] ?? "";
    const out = new Set<string>();
    if (first && last && first !== last) {
      out.add(suggestHandle(`${first} ${last}`));
      out.add(suggestHandle(`${first}${last[0]}`));
      out.add(suggestHandle(`${first[0]}${last}`));
    }
    if (first) {
      out.add(suggestHandle(first));
    }
    return Array.from(out)
      .filter((h) => h.length >= 3)
      .slice(0, 3);
  }, [name, user?.displayName]);

  const avatarUrl = profile?.avatarUrl ?? user?.photoURL ?? null;
  const email = profile?.email ?? user?.email ?? "";

  const canSubmit =
    handleStatus === "available" && name.trim().length > 0 && !submitting;

  const handleSubmit = async () => {
    if (!user || !canSubmit) {
      return;
    }
    setSubmitting(true);
    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) {
        say({
          look: "toast",
          tone: "failed",
          text: "Unable to sign you in. Refresh the page and try again.",
          irreversible: true,
        });
        setSubmitting(false);
        return;
      }
      const exists = profile != null;
      const method = exists ? "PUT" : "POST";
      const body = exists
        ? { name, handle, avatarUrl }
        : { name, mode: "solo", handle, avatarUrl };
      const res = await fetch("/api/builder", {
        method,
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        say({
          look: "toast",
          tone: "failed",
          text: data.error ?? "Could not set handle. Try again.",
          irreversible: true,
        });
        setSubmitting(false);
        return;
      }
      router.replace(destination);
    } catch (err) {
      logger.error("Failed to claim handle:", err);
      say({
        look: "toast",
        tone: "failed",
        text: "Unable to save your handle. Try again.",
        irreversible: true,
      });
      setSubmitting(false);
    }
  };

  if (error) {
    return (
      <FormPage width="narrow">
        <AuthHeader title="Sign-in failed." description={error} />
        <AuthTextLink
          href={`/signin?redirect=${encodeURIComponent(destination)}`}
          className="inline-block text-control"
        >
          Back to sign in &rarr;
        </AuthTextLink>
      </FormPage>
    );
  }

  if (!tokenExchangeDone || profileLoading || !user) {
    return (
      <FormPage width="narrow">
        <div className="flex flex-col items-center justify-center gap-4 py-8">
          <Loader2 className="size-5 text-ink-2" />
          <p className="text-control text-ink-2">Completing sign-in…</p>
        </div>
      </FormPage>
    );
  }

  return (
    <FormPage
      width="narrow"
      fineprint={
        <p className="text-meta text-ink-2">
          You can change any of this in settings.
        </p>
      }
    >
      <AuthHeader
        title="Almost there."
        description="We grabbed what we could from LinkedIn. Just set your handle."
      />

      <LinkedInClaimForm
        avatarUrl={avatarUrl}
        name={name}
        setName={setName}
        handle={handle}
        setHandle={setHandle}
        setHandleStatus={setHandleStatus}
        email={email}
        suggestions={suggestions}
        submitting={submitting}
        canSubmit={canSubmit}
        onSubmit={() => void handleSubmit()}
      />
    </FormPage>
  );
}

export default function LinkedInCompletePage() {
  return (
    <Suspense
      fallback={
        <FormPage width="narrow">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-5 text-ink-2" />
          </div>
        </FormPage>
      }
    >
      <LinkedInCompleteInner />
    </Suspense>
  );
}
