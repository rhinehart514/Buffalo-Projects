"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { JoinAccountStep } from "./JoinAccountStep";
import type { JoinStep } from "./JoinShared";
import { JoinTokenInvite } from "./JoinTokenInvite";
import { JoinWorkStep } from "./JoinWorkStep";

import { AuthTextLink, FocusShell } from "@/components/auth/FocusShell";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { suggestHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";

interface ExistingBuilderSummary {
  handle?: string | null;
  defaultProjectId?: string | null;
}

type AccountState =
  | "anonymous"
  | "checking"
  | "complete" // account + a work page already exist → nothing to do here
  | "active"; // run the account-first flow (account and/or work step)

// Onboarding is finished only once a work page exists — having reserved a handle
// is not enough, since account-first creates the handle before any work.
function hasFinishedOnboarding(builder: ExistingBuilderSummary | null): boolean {
  return Boolean(builder?.handle && builder?.defaultProjectId);
}

function cleanHandleSuggestion(value: string) {
  return suggestHandle(value).replace(/^-|-$/g, "");
}

function suggestionsFromEmail(emailLocal: string) {
  if (!emailLocal) {
    return [];
  }
  const suggestion = cleanHandleSuggestion(emailLocal.replace(/[._-]+/g, " "));
  return suggestion.length >= 3 ? [suggestion] : [];
}

export function JoinScreen() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const justConnectedGithub = searchParams.get("github") === "connected";
  const { user, loading: authLoading, initialized } = useAuthStore();

  const [step, setStep] = useState<JoinStep>("account");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [accountState, setAccountState] = useState<AccountState>("checking");
  const [existingBuilder, setExistingBuilder] =
    useState<ExistingBuilderSummary | null>(null);

  useEffect(() => {
    if (authLoading || !initialized) {
      setAccountState("checking");
      return;
    }

    if (!user) {
      setExistingBuilder(null);
      setAccountState("anonymous");
      setStep("account");
      return;
    }

    let active = true;
    setAccountState("checking");
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          if (active) {
            setExistingBuilder(null);
            setAccountState("active");
            setStep("account");
          }
          return;
        }
        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!active) {
          return;
        }
        const data = res.ok
          ? ((await res.json()) as { builder?: Record<string, unknown> | null })
          : { builder: null };
        const builder = data.builder
          ? {
              handle:
                typeof data.builder["handle"] === "string"
                  ? data.builder["handle"]
                  : null,
              defaultProjectId:
                typeof data.builder["defaultProjectId"] === "string"
                  ? data.builder["defaultProjectId"]
                  : null,
            }
          : null;
        setExistingBuilder(builder);
        if (builder?.handle) {
          setHandle(builder.handle);
          setHandleStatus("idle");
        }

        // Returning from GitHub OAuth, or an account that exists without a work
        // page yet → resume on the work step. A finished page → done.
        if (hasFinishedOnboarding(builder) && !justConnectedGithub) {
          setAccountState("complete");
        } else if (builder?.handle) {
          setAccountState("active");
          setStep("work");
        } else {
          setAccountState("active");
          setStep("account");
        }
      } catch {
        if (active) {
          setExistingBuilder(null);
          setAccountState("active");
          setStep("account");
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user, authLoading, initialized, justConnectedGithub]);

  // Token invite flow is preserved unchanged.
  if (token) {
    return <JoinTokenInvite token={token} />;
  }

  if (accountState === "checking") {
    return (
      <FocusShell>
        <div className="flex flex-col gap-3 py-4 text-center">
          <p className="text-[15px] font-semibold text-foreground">
            Checking your account.
          </p>
        </div>
      </FocusShell>
    );
  }

  if (accountState === "complete") {
    return (
      <FocusShell>
        <div className="flex flex-col gap-3 py-4 text-center">
          <p className="text-[15px] font-semibold text-foreground">
            You already have an account.
          </p>
          <AuthTextLink href="/app" className="block text-[13px]">
            Open workspace &rarr;
          </AuthTextLink>
        </div>
      </FocusShell>
    );
  }

  const emailLocal = user?.email ? (user.email.split("@")[0] ?? "") : "";
  const handleSuggestions = suggestionsFromEmail(emailLocal);

  return (
    <FocusShell
      align="top"
      maxWidth={step === "work" ? 900 : 560}
      cardClassName="border-border shadow-sm"
      fineprint={
        user ? (
          <p className="text-[13px] text-foreground-secondary">
            Signed in as {user.email ?? "your account"}.
          </p>
        ) : (
          <p className="text-[13px] text-foreground-secondary">
            Already have an account?{" "}
            <AuthTextLink href="/signin">Sign in &rarr;</AuthTextLink>
          </p>
        )
      }
    >
      {step === "account" && (
        <JoinAccountStep
          handle={handle}
          setHandle={setHandle}
          handleStatus={handleStatus}
          setHandleStatus={setHandleStatus}
          handleSuggestions={handleSuggestions}
          existingHandle={existingBuilder?.handle ?? undefined}
          onComplete={() => setStep("work")}
        />
      )}

      {step === "work" && (
        <JoinWorkStep
          handle={handle || existingBuilder?.handle || ""}
          justConnectedGithub={justConnectedGithub}
          onBack={
            user && existingBuilder?.handle
              ? undefined
              : () => setStep("account")
          }
        />
      )}
    </FocusShell>
  );
}
