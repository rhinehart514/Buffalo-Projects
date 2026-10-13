"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { JoinAccountStep } from "./JoinAccountStep";
import { JoinTokenInvite } from "./JoinTokenInvite";

import { FocusShell } from "@/components/auth/FocusShell";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { Loader2 } from "@/icons";
import { authReturnPath } from "@/lib/authReturnPath";
import { suggestHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

interface ExistingBuilderSummary {
  name?: string | null;
  handle?: string | null;
}

function cleanHandleSuggestion(value: string): string {
  return suggestHandle(value).replace(/^-|-$/g, "");
}

/** Existing-account and collaboration handoff only. Cohort interest is public and accountless. */
export function JoinScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const redirectParam = searchParams.get("redirect");
  const safeRedirect = authReturnPath(redirectParam);
  const signInHref = safeRedirect
    ? `/signin?redirect=${encodeURIComponent(safeRedirect)}`
    : "/signin";

  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.loading);
  const initialized = useAuthStore((state) => state.initialized);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [existingBuilder, setExistingBuilder] =
    useState<ExistingBuilderSummary | null>(null);
  const [checkingBuilder, setCheckingBuilder] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initialized || authLoading) {
      return;
    }
    if (!user) {
      setExistingBuilder(null);
      setCheckingBuilder(false);
      return;
    }

    let active = true;
    setCheckingBuilder(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          return;
        }
        const response = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!active || !response.ok) {
          return;
        }
        const payload = (await response.json()) as {
          builder?: ExistingBuilderSummary | null;
        };
        const builder = payload.builder ?? null;
        setExistingBuilder(builder);
        setName(builder?.name ?? user.displayName ?? "");
        if (builder?.handle) {
          setHandle(builder.handle);
          setHandleStatus("idle");
        }
      } catch (error) {
        logger.error("Could not load the account handoff:", error);
      } finally {
        if (active) {
          setCheckingBuilder(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, initialized, user]);

  const handleSuggestions = useMemo(() => {
    const sources = [
      name,
      user?.displayName ?? "",
      user?.email?.split("@")[0] ?? "",
    ];
    return Array.from(
      new Set(
        sources
          .filter(Boolean)
          .map(cleanHandleSuggestion)
          .filter((value) => value.length >= 3),
      ),
    ).slice(0, 3);
  }, [name, user?.displayName, user?.email]);

  const ensureBuilder = useCallback(
    async (idToken: string): Promise<boolean> => {
      const headers = {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      };
      const fail = async (response: Response): Promise<false> => {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (response.status === 409) {
          setHandleStatus("taken");
        }
        toast.error(
          payload.error ?? "Could not finish your account. Try again.",
        );
        return false;
      };
      const trimmedName = name.trim();

      if (!existingBuilder) {
        const response = await fetch("/api/builder", {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: trimmedName,
            handle,
            mode: "solo",
            skipDefaultProject: true,
          }),
        });
        if (!response.ok) {
          return fail(response);
        }
        setExistingBuilder({ name: trimmedName, handle });
        return true;
      }

      // The API keeps a handle change as its own identity transition, so an
      // existing builder sends a changed handle separately from the name.
      if (handle && handle !== existingBuilder.handle) {
        const renamed = await fetch("/api/builder", {
          method: "PUT",
          headers,
          body: JSON.stringify({ handle }),
        });
        if (!renamed.ok) {
          return fail(renamed);
        }
        setExistingBuilder((current) => ({ ...current, handle }));
      }
      if (trimmedName !== (existingBuilder.name ?? "")) {
        const response = await fetch("/api/builder", {
          method: "PUT",
          headers,
          body: JSON.stringify({ name: trimmedName }),
        });
        if (!response.ok) {
          return fail(response);
        }
      }
      setExistingBuilder({ name: trimmedName, handle });
      return true;
    },
    [existingBuilder, handle, name],
  );

  const finish = useCallback(async () => {
    setSaving(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) {
        toast.error("Sign in again so we can save this.");
        setSaving(false);
        return;
      }
      const hadProfile = Boolean(existingBuilder);
      if (!(await ensureBuilder(idToken))) {
        setSaving(false);
        return;
      }
      toast.success(hadProfile ? "Profile saved." : "Account created.");
      router.push(safeRedirect ?? "/app");
    } catch (error) {
      logger.error("Account handoff failed:", error);
      toast.error("Could not finish your account. Try again.");
      setSaving(false);
    }
  }, [ensureBuilder, existingBuilder, router, safeRedirect]);

  if (token) {
    return <JoinTokenInvite token={token} />;
  }

  if (!initialized || authLoading || checkingBuilder) {
    return (
      <FocusShell>
        <div
          className="flex flex-col items-center justify-center gap-3 py-8"
          role="status"
        >
          <Loader2
            className="size-5 text-foreground-secondary"
            aria-hidden="true"
          />
          <p className="text-[13px] text-foreground-secondary">
            Preparing your account…
          </p>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell align="top" variant="band" maxWidth={720}>
      <JoinAccountStep
        name={name}
        setName={setName}
        handle={handle}
        setHandle={setHandle}
        handleStatus={handleStatus}
        setHandleStatus={setHandleStatus}
        handleSuggestions={handleSuggestions}
        existingHandle={existingBuilder?.handle ?? undefined}
        signInHref={signInHref}
        saving={saving}
        onComplete={() => void finish()}
      />
    </FocusShell>
  );
}
