"use client";

import { getAuth, signInWithCustomToken } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
  FocusShell,
} from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
import { Button } from "@/components/ui-next";
import { Loader2, Lock } from "@/icons";
import { suggestHandle } from "@/lib/handle";
import { auth } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

interface BuilderProfile {
  handle?: string;
  name?: string;
  avatarUrl?: string;
  email?: string;
}

function LinkedInCompleteInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [tokenExchangeDone, setTokenExchangeDone] = useState(false);
  const [profile, setProfile] = useState<BuilderProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [submitting, setSubmitting] = useState(false);

  // Step 1: exchange custom token if present
  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setTokenExchangeDone(true);
      return;
    }
    const firebaseAuth = auth;
    if (!firebaseAuth) {
      setError("Authentication is not configured.");
      return;
    }
    void signInWithCustomToken(firebaseAuth, token)
      .then(() => {
        // Set session cookie via API
        return fetch("/api/auth/session", { method: "POST" });
      })
      .then(() => setTokenExchangeDone(true))
      .catch((err: unknown) => {
        logger.error("LinkedIn sign-in completion failed:", err);
        setError("Sign-in failed. Please try again.");
      });
  }, [searchParams]);

  // Step 2: load builder profile to determine if handle already set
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
            router.replace("/app");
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
  }, [router, tokenExchangeDone, user]);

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
        toast.error("Authentication error. Please refresh and try again.");
        setSubmitting(false);
        return;
      }
      // Create or update builder profile, then set handle
      const exists = profile != null;
      const method = exists ? "PUT" : "POST";
      const body = exists ? { name, handle } : { name, mode: "solo", handle };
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
        toast.error(data.error ?? "Could not set handle. Try again.");
        setSubmitting(false);
        return;
      }
      router.replace("/app");
    } catch (err) {
      logger.error("Failed to claim handle:", err);
      toast.error("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  if (error) {
    return (
      <FocusShell>
        <div className="space-y-3 text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign-in failed.
          </h1>
          <p className="text-[13px] text-foreground-secondary">{error}</p>
          <AuthTextLink href="/signin" className="inline-block text-[13px]">
            Back to sign in &rarr;
          </AuthTextLink>
        </div>
      </FocusShell>
    );
  }

  if (!tokenExchangeDone || profileLoading || !user) {
    return (
      <FocusShell>
        <div className="flex flex-col items-center justify-center gap-4 py-8">
          <Loader2 className="h-5 w-5 animate-spin text-foreground-secondary" />
          <p className="text-[13px] text-foreground-secondary">
            Completing sign-in…
          </p>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      fineprint={
        <p className="text-[12px] text-foreground-secondary">
          You can change any of this in settings.
        </p>
      }
    >
      <div className="mb-6 space-y-1.5">
        <h1 className="font-sans text-2xl font-bold tracking-tight text-foreground">
          Almost there.
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          We grabbed what we could from LinkedIn. Just set your handle.
        </p>
      </div>

      {/* Avatar */}
      <div className="mb-6 flex flex-col items-center gap-1.5">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Profile"
            className="h-16 w-16 rounded-full border border-glass-border object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-glass-border bg-glass-fill text-[18px] font-medium text-foreground-secondary">
            {(name || "?").charAt(0).toUpperCase()}
          </div>
        )}
        <button
          type="button"
          className="text-[12px] text-foreground-secondary hover:text-foreground transition-colors"
          aria-label="Change profile photo"
          onClick={() =>
            toast.info("Photo change coming soon — for now, edit in settings.")
          }
        >
          Change photo
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="space-y-4"
      >
        <AuthInput
          id="name"
          type="text"
          label="Name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoComplete="name"
          disabled={submitting}
        />

        <div className="space-y-2">
          <HandleInput
            id="handle"
            label="Choose your handle"
            value={handle}
            onChange={setHandle}
            onStatusChange={setHandleStatus}
            autoFocus
          />
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <Button
                  key={s}
                  type="button"
                  onClick={() => setHandle(s)}
                  variant="secondary"
                  size="xs"
                  className="rounded-full text-[11px] text-foreground-secondary hover:text-foreground"
                >
                  {s}
                </Button>
              ))}
            </div>
          )}
        </div>

        <AuthInput
          id="email"
          type="email"
          label="Email"
          value={email}
          readOnly
          aria-readonly="true"
          disabled
          title="Email comes from your LinkedIn account."
          rightSlot={
            <Lock
              className="h-3.5 w-3.5 text-foreground-secondary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          }
        />

        <AuthSubmitButton disabled={!canSubmit} isLoading={submitting}>
          Claim my project page
        </AuthSubmitButton>
      </form>
    </FocusShell>
  );
}

export default function LinkedInCompletePage() {
  return (
    <Suspense
      fallback={
        <FocusShell>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-foreground-secondary" />
          </div>
        </FocusShell>
      }
    >
      <LinkedInCompleteInner />
    </Suspense>
  );
}
