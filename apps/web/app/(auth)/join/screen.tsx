"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { JoinAccountStep } from "./JoinAccountStep";
import {
  JoinCohortIntentStep,
  type JoinApplicationValues,
} from "./JoinCohortIntentStep";
import { JoinTokenInvite } from "./JoinTokenInvite";

import { AuthTextLink, FocusShell } from "@/components/auth/FocusShell";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { Loader2 } from "@/icons";
import { suggestHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

const APPLICATION_DRAFT_KEY = "bp-cohort-application-v1";

const EMPTY_APPLICATION: JoinApplicationValues = {
  currentBuild: "",
  stuckOn: "",
  wantToLearnNext: "",
  canHelpWith: "",
  skillLevel: "some",
  availability: "",
  artifactUrl: "",
  artifactDescription: "",
};

interface ExistingBuilderSummary {
  name?: string | null;
  handle?: string | null;
}

function readApplicationDraft(): JoinApplicationValues {
  try {
    const raw = sessionStorage.getItem(APPLICATION_DRAFT_KEY);
    if (!raw) {
      return EMPTY_APPLICATION;
    }
    const parsed = JSON.parse(raw) as Partial<JoinApplicationValues>;
    return {
      ...EMPTY_APPLICATION,
      ...parsed,
      skillLevel:
        parsed.skillLevel === "new" ||
        parsed.skillLevel === "experienced" ||
        parsed.skillLevel === "some"
          ? parsed.skillLevel
          : "some",
    };
  } catch {
    return EMPTY_APPLICATION;
  }
}

function cleanHandleSuggestion(value: string): string {
  return suggestHandle(value).replace(/^-|-$/g, "");
}

export function JoinScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const ref = searchParams.get("ref");
  const redirectParam = searchParams.get("redirect");
  const safeRedirect =
    redirectParam?.startsWith("/") && !redirectParam.startsWith("//")
      ? redirectParam
      : null;
  const accountOnly =
    searchParams.get("start") === "account" || safeRedirect !== null;

  const { user, loading: authLoading, initialized } = useAuthStore();
  const [phase, setPhase] = useState<"application" | "account">(
    accountOnly ? "account" : "application",
  );
  const [application, setApplication] =
    useState<JoinApplicationValues>(EMPTY_APPLICATION);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [existingBuilder, setExistingBuilder] =
    useState<ExistingBuilderSummary | null>(null);
  const [checkingBuilder, setCheckingBuilder] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accountOnly) {
      setApplication(readApplicationDraft());
    }
  }, [accountOnly]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [phase]);

  useEffect(() => {
    if (accountOnly) {
      return;
    }
    try {
      sessionStorage.setItem(
        APPLICATION_DRAFT_KEY,
        JSON.stringify(application),
      );
    } catch {
      // The in-memory form still works when session storage is unavailable.
    }
  }, [accountOnly, application]);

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
        if (builder?.name) {
          setName(builder.name);
        } else if (user.displayName) {
          setName(user.displayName);
        }
        if (builder?.handle) {
          setHandle(builder.handle);
          setHandleStatus("idle");
        }
      } catch (error) {
        logger.error("Could not load the join account:", error);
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

  const updateApplication = useCallback(
    <K extends keyof JoinApplicationValues>(
      key: K,
      value: JoinApplicationValues[K],
    ) => {
      setApplication((current) => ({ ...current, [key]: value }));
    },
    [],
  );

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
      const exists = Boolean(existingBuilder);
      const method = exists ? "PUT" : "POST";
      const body = exists
        ? { name: name.trim(), handle }
        : {
            name: name.trim(),
            handle,
            mode: "solo",
            skipDefaultProject: true,
          };
      const response = await fetch("/api/builder", {
        method,
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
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
      }
      setExistingBuilder({ name: name.trim(), handle });
      return true;
    },
    [existingBuilder, handle, name],
  );

  const submitApplication = useCallback(
    async (idToken: string): Promise<boolean> => {
      const response = await fetch("/api/cohort-apply", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          signals: {
            currentBuild: application.currentBuild.trim(),
            stuckOn: application.stuckOn.trim(),
            wantToLearnNext: application.wantToLearnNext.trim(),
            canHelpWith: application.canHelpWith.trim(),
            skillLevel: application.skillLevel,
          },
          application: {
            availability: application.availability.trim(),
            ...(application.artifactUrl.trim()
              ? { artifactUrl: application.artifactUrl.trim() }
              : {}),
            ...(application.artifactDescription.trim()
              ? { artifactDescription: application.artifactDescription.trim() }
              : {}),
          },
          source: ref ? `join:${ref}` : "join",
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(
          payload.error ?? "Could not save your application. Try again.",
        );
        return false;
      }
      return true;
    },
    [application, ref],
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
      if (!(await ensureBuilder(idToken))) {
        setSaving(false);
        return;
      }
      if (!accountOnly && !(await submitApplication(idToken))) {
        setSaving(false);
        return;
      }

      if (!accountOnly) {
        try {
          sessionStorage.removeItem(APPLICATION_DRAFT_KEY);
        } catch {
          // The application is already persisted on the server.
        }
        toast.success(
          "Application received. We will be in touch as the room forms.",
        );
      } else {
        toast.success("Account created.");
      }
      router.push(accountOnly ? (safeRedirect ?? "/app") : "/app");
    } catch (error) {
      logger.error("Join submission failed:", error);
      toast.error("Could not submit this yet. Your answers are still here.");
      setSaving(false);
    }
  }, [accountOnly, ensureBuilder, router, safeRedirect, submitApplication]);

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
            className="size-5 animate-spin text-foreground-secondary"
            aria-hidden="true"
          />
          <p className="text-[13px] text-foreground-secondary">
            Preparing your application…
          </p>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      align="top"
      variant="band"
      maxWidth={720}
      fineprint={
        !user && phase === "application" ? (
          <p className="text-[12px] text-foreground-secondary">
            Already have an account?{" "}
            <AuthTextLink href="/signin">Sign in</AuthTextLink>
          </p>
        ) : undefined
      }
    >
      {!accountOnly && phase === "application" ? (
        <JoinCohortIntentStep
          values={application}
          onChange={updateApplication}
          onContinue={() => setPhase("account")}
          saving={saving}
        />
      ) : (
        <JoinAccountStep
          applicationMode={!accountOnly}
          name={name}
          setName={setName}
          handle={handle}
          setHandle={setHandle}
          handleStatus={handleStatus}
          setHandleStatus={setHandleStatus}
          handleSuggestions={handleSuggestions}
          existingHandle={existingBuilder?.handle ?? undefined}
          saving={saving}
          onComplete={() => void finish()}
          onBack={
            accountOnly || saving ? undefined : () => setPhase("application")
          }
        />
      )}
    </FocusShell>
  );
}
