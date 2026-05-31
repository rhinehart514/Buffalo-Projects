"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { JoinAccountCreationStep } from "./JoinAccountCreationStep";
import { JoinProjectInputStep } from "./JoinProjectInputStep";
import type { JoinStep, OwnershipIntent, VisibilityIntent } from "./JoinShared";
import { JoinTokenInvite } from "./JoinTokenInvite";

import { AuthTextLink, FocusShell } from "@/components/auth/FocusShell";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { suggestHandle } from "@/lib/handle";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { useAuthStore } from "@/stores/authStore";

interface ExistingBuilderSummary {
  handle?: string | null;
  defaultProjectId?: string | null;
}

type AccountState =
  | "anonymous"
  | "checking"
  | "has-builder"
  | "missing-builder";

function hasFinishedWorkPage(builder: ExistingBuilderSummary | null): boolean {
  return Boolean(builder?.handle);
}

function uniqueHandles(values: string[]) {
  return Array.from(new Set(values.filter((value) => value.length >= 3))).slice(
    0,
    3,
  );
}

function cleanHandleSuggestion(value: string) {
  return suggestHandle(value).replace(/^-|-$/g, "");
}

function suggestionsForArtifact(
  artifact: ParsedArtifact | null,
  emailLocal: string,
) {
  if (!artifact) {
    return uniqueHandles(
      emailLocal
        ? [cleanHandleSuggestion(emailLocal.replace(/[._-]+/g, " "))]
        : [],
    );
  }

  const githubOwner =
    artifact.type === "github" && artifact.metadata?.owner
      ? cleanHandleSuggestion(artifact.metadata.owner)
      : "";
  const titleHandle = cleanHandleSuggestion(artifact.title);
  const emailHandle = emailLocal
    ? cleanHandleSuggestion(emailLocal.replace(/[._-]+/g, " "))
    : "";

  return uniqueHandles([githubOwner, titleHandle, emailHandle]);
}

export function JoinScreen() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { user, loading: authLoading, initialized } = useAuthStore();

  const [step, setStep] = useState<JoinStep>("input");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [artifact, setArtifact] = useState<ParsedArtifact | null>(null);
  const [rawInput, setRawInput] = useState("");
  const [ownershipIntent, setOwnershipIntent] =
    useState<OwnershipIntent>("owned");
  // Join preserves work privately; the builder chooses link/public visibility
  // later from the workspace.
  const visibilityIntent: VisibilityIntent = "draft";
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
      return;
    }

    let active = true;
    setAccountState("checking");
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const token = await getAuth().currentUser?.getIdToken();
        if (!token) {
          if (active) {
            setExistingBuilder(null);
            setAccountState("missing-builder");
          }
          return;
        }
        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) {
          return;
        }
        if (!res.ok) {
          setExistingBuilder(null);
          setAccountState("missing-builder");
          return;
        }
        const data = (await res.json()) as {
          builder?: Record<string, unknown> | null;
        };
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
        setAccountState(
          hasFinishedWorkPage(builder) ? "has-builder" : "missing-builder",
        );
      } catch {
        if (active) {
          setExistingBuilder(null);
          setAccountState("missing-builder");
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user, authLoading, initialized]);

  // Token invite flow is preserved unchanged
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

  if (accountState === "has-builder") {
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
  const handleSuggestions = suggestionsForArtifact(artifact, emailLocal);

  return (
    <FocusShell
      align={step === "account" ? "top" : "center"}
      maxWidth={step === "input" ? 820 : 900}
      cardClassName="border-border shadow-sm"
      fineprint={
        user ? (
          <p className="text-[13px] text-foreground-secondary">
            Signed in as {user.email ?? "your account"}. We&apos;ll keep this
            account and create the work page it is missing.
          </p>
        ) : (
          <p className="text-[13px] text-foreground-secondary">
            Already have an account?{" "}
            <AuthTextLink href="/signin">Sign in &rarr;</AuthTextLink>
          </p>
        )
      }
    >
      {step === "input" && (
        <JoinProjectInputStep
          onArtifact={(parsed, raw, ownership) => {
            setArtifact(parsed);
            setRawInput(raw);
            setOwnershipIntent(ownership);
            if (!handle) {
              const [suggestion] = suggestionsForArtifact(parsed, emailLocal);
              if (suggestion) {
                setHandle(suggestion);
                setHandleStatus("idle");
              }
            }
            setStep("account");
          }}
        />
      )}

      {step === "account" && artifact && (
        <JoinAccountCreationStep
          artifact={artifact}
          rawInput={rawInput}
          ownershipIntent={ownershipIntent}
          visibilityIntent={visibilityIntent}
          existingBuilder={existingBuilder}
          handle={handle}
          setHandle={setHandle}
          handleStatus={handleStatus}
          setHandleStatus={setHandleStatus}
          handleSuggestions={handleSuggestions}
          onBack={() => setStep("input")}
        />
      )}
    </FocusShell>
  );
}
