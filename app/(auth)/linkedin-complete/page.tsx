"use client";

import { getAuth, signInWithCustomToken } from "firebase/auth";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AuthInput, FocusShell } from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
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
            window.location.href = "/dashboard";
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
  }, [tokenExchangeDone, user]);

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
      window.location.href = "/dashboard";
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
          <Link
            href="/signin"
            className="inline-block text-[13px] hover:underline"
            style={{ color: "rgba(59,130,246,0.85)" }}
          >
            Back to sign in &rarr;
          </Link>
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
        <p className="text-[12px] text-muted-foreground">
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
          className="text-[12px] text-muted-foreground hover:text-foreground transition-colors"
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
                <button
                  key={s}
                  type="button"
                  role="button"
                  onClick={() => setHandle(s)}
                  className="rounded-full border border-glass-border bg-glass-fill px-2.5 py-1 text-[11px] font-medium text-foreground-secondary transition-colors hover:border-glass-border-hover hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-[13px] font-medium text-foreground-secondary"
          >
            Email
          </label>
          <div
            className="relative flex h-11 items-center rounded-button border border-glass-border bg-[rgba(255,255,255,0.04)] backdrop-blur-surface"
            title="Email comes from your LinkedIn account."
          >
            <input
              id="email"
              type="email"
              value={email}
              readOnly
              aria-readonly="true"
              className="h-full w-full bg-transparent px-3.5 pr-10 text-[14px] text-foreground-secondary outline-none cursor-not-allowed"
            />
            <Lock
              className="absolute right-3 h-3.5 w-3.5 text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="flex h-11 w-full items-center justify-center rounded-button bg-foreground text-[14px] font-medium text-background shadow-[0_4px_16px_rgba(59,130,246,0.15)] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Claim my project page"
          )}
        </button>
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
