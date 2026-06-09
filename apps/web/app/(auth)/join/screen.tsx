"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { JoinAccountStep } from "./JoinAccountStep";
import {
  projectBodyFromCandidate,
  type JoinCandidate,
  type JoinStep,
} from "./JoinShared";
import { JoinTokenInvite } from "./JoinTokenInvite";
import { JoinWorkStep } from "./JoinWorkStep";

import { AuthTextLink, FocusShell } from "@/components/auth/FocusShell";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { ROOMS } from "@/data/buffalo-events";
import { suggestHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

interface ExistingBuilderSummary {
  handle?: string | null;
  defaultProjectId?: string | null;
}

type AccountState =
  | "anonymous"
  | "checking"
  | "complete" // account + a work page already exist → nothing to do here
  | "active"; // run the paste-first flow (work and/or account step)

// The collected record survives reloads and OAuth round-trips (GitHub,
// LinkedIn) in sessionStorage — same tab only, gone when the tab closes.
const DRAFT_KEY = "bp-join-draft-v1";

interface JoinDraft {
  candidates: JoinCandidate[];
  primaryId: string | null;
  ref: string | null;
}

function readDraft(): JoinDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as JoinDraft;
    return Array.isArray(parsed.candidates) ? parsed : null;
  } catch {
    return null;
  }
}

// Onboarding is finished only once a work page exists — having reserved a handle
// is not enough, since the handle is claimed before the record is saved.
function hasFinishedOnboarding(
  builder: ExistingBuilderSummary | null,
): boolean {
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const justConnectedGithub = searchParams.get("github") === "connected";
  const refParam = searchParams.get("ref");
  const { user, loading: authLoading, initialized } = useAuthStore();

  const [step, setStep] = useState<JoinStep>("work");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [accountState, setAccountState] = useState<AccountState>("checking");
  const [existingBuilder, setExistingBuilder] =
    useState<ExistingBuilderSummary | null>(null);

  const [candidates, setCandidatesState] = useState<JoinCandidate[]>([]);
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [eventRef, setEventRef] = useState<string | null>(refParam);
  const [saving, setSaving] = useState(false);

  // Once the visitor is moving through the flow (continue clicked, account
  // submitting), auth-state changes (signUp mid-flow) must not re-route them.
  const flowStartedRef = useRef(false);

  const event = eventRef
    ? (ROOMS.find((room) => room.id === eventRef) ?? null)
    : null;

  // Restore a draft from a reload or an OAuth round-trip.
  useEffect(() => {
    const draft = readDraft();
    if (draft) {
      setCandidatesState(draft.candidates);
      setPrimaryId(draft.primaryId);
      if (!refParam && draft.ref) {
        setEventRef(draft.ref);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist the draft as it changes.
  useEffect(() => {
    try {
      if (candidates.length === 0) {
        sessionStorage.removeItem(DRAFT_KEY);
      } else {
        sessionStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            candidates,
            primaryId,
            ref: eventRef,
          } satisfies JoinDraft),
        );
      }
    } catch {
      // Storage full/blocked — the in-memory flow still works.
    }
  }, [candidates, primaryId, eventRef]);

  const setCandidates = useCallback(
    (update: (current: JoinCandidate[]) => JoinCandidate[]) => {
      setCandidatesState(update);
    },
    [],
  );

  useEffect(() => {
    if (authLoading || !initialized) {
      setAccountState("checking");
      return;
    }

    if (!user) {
      setExistingBuilder(null);
      setAccountState("anonymous");
      if (!flowStartedRef.current) {
        setStep("work");
      }
      return;
    }

    // Mid-flow auth change (the account step just signed the visitor up):
    // keep their place, the orchestrator is about to save.
    if (flowStartedRef.current) {
      setAccountState("active");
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
            setStep("work");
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

        // Returning from GitHub OAuth, or an account that exists without a
        // work page yet → resume on the work step. A finished page → done.
        if (hasFinishedOnboarding(builder) && !justConnectedGithub) {
          setAccountState("complete");
        } else {
          setAccountState("active");
          setStep("work");
        }
      } catch {
        if (active) {
          setExistingBuilder(null);
          setAccountState("active");
          setStep("work");
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user, authLoading, initialized, justConnectedGithub]);

  // Save the collected record under the claimed handle: the lead work creates
  // the builder's default work page, the rest become additional projects, and
  // an event arrival is logged as a claim for the founder's manual review.
  const saveRecord = useCallback(
    async (claimedHandle: string) => {
      const included = candidates.filter((c) => c.included && c.title.trim());
      if (included.length === 0) {
        toast.error("Add at least one work item to continue.");
        return;
      }
      setSaving(true);
      try {
        const { getAuth } = await import("firebase/auth");
        const authUser = getAuth().currentUser;
        const idToken = await authUser?.getIdToken();
        if (!idToken) {
          toast.error("Sign in required.");
          setSaving(false);
          return;
        }
        const authHeaders = {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        };

        const primary =
          included.find((c) => c.id === primaryId) ?? included[0]!;
        const rest = included.filter((c) => c.id !== primary.id);

        // Primary goes through /api/builder so it becomes the default work
        // page (sets defaultProjectId + first work entry).
        let primaryProjectId: string | null = null;
        const primaryRes = await fetch("/api/builder", {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            handle: claimedHandle,
            mode: "solo",
            ownershipIntent: "owned",
            artifact: {
              type: primary.artifact.type,
              title: primary.title.trim(),
              description: primary.artifact.description,
              sourceUrl: primary.artifact.sourceUrl,
              rawInput: primary.title.trim(),
              metadata: primary.artifact.metadata,
            },
          }),
        });
        if (primaryRes.ok) {
          const data = (await primaryRes.json().catch(() => ({}))) as {
            defaultProject?: { id?: string };
          };
          primaryProjectId = data.defaultProject?.id ?? null;
        } else {
          const d = (await primaryRes.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(d.error ?? "Couldn't save your record.");
          setSaving(false);
          return;
        }

        const results = await Promise.allSettled(
          rest.map((candidate) =>
            fetch("/api/builder/projects", {
              method: "POST",
              headers: authHeaders,
              body: JSON.stringify(projectBodyFromCandidate(candidate)),
            }),
          ),
        );
        const failed = results.filter(
          (r) =>
            r.status === "rejected" ||
            (r.status === "fulfilled" && !r.value.ok),
        ).length;

        // Event arrival → a claim row for manual review (existing GTM
        // collection; nothing renders publicly from this).
        if (event && authUser?.email) {
          try {
            await fetch("/api/events/claim", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                relationship: "started_project",
                context: "join-ref",
                handle: claimedHandle,
                email: authUser.email,
                eventId: event.id,
                eventName: event.name,
                note: `join?ref=${event.id} — saved ${included.length} work item(s)`,
              }),
            });
          } catch (err) {
            logger.error("Event claim from join failed:", err);
          }
        }

        if (failed > 0) {
          toast.warning(
            `Saved your record. ${failed} item${failed === 1 ? "" : "s"} didn't import — add ${failed === 1 ? "it" : "them"} from your workspace.`,
          );
        } else {
          toast.success(
            `Saved ${included.length} work item${included.length === 1 ? "" : "s"} privately.`,
          );
        }
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          // Non-fatal.
        }
        router.push(primaryProjectId ? `/app/${primaryProjectId}` : "/app");
      } catch (err) {
        logger.error("Record save failed:", err);
        toast.error("Couldn't save your record. Try again.");
        setSaving(false);
      }
    },
    [candidates, primaryId, event, router],
  );

  const onWorkContinue = useCallback(() => {
    flowStartedRef.current = true;
    if (user && existingBuilder?.handle) {
      // Returning builder with a handle: no claim step needed, save directly.
      void saveRecord(existingBuilder.handle);
      return;
    }
    setStep("account");
  }, [user, existingBuilder, saveRecord]);

  const onAccountComplete = useCallback(() => {
    flowStartedRef.current = true;
    void saveRecord(handle);
  }, [saveRecord, handle]);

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
  const includedCount = candidates.filter(
    (c) => c.included && c.title.trim(),
  ).length;

  return (
    <FocusShell
      align="top"
      variant={step === "work" ? "band" : "card"}
      maxWidth={step === "work" ? 1040 : 560}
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
      {step === "work" && (
        <JoinWorkStep
          mode={user ? "authed" : "anonymous"}
          candidates={candidates}
          setCandidates={setCandidates}
          primaryId={primaryId}
          setPrimaryId={setPrimaryId}
          eventName={event?.name ?? null}
          justConnectedGithub={justConnectedGithub}
          onContinue={onWorkContinue}
          continuing={saving}
        />
      )}

      {step === "account" && (
        <JoinAccountStep
          handle={handle}
          setHandle={setHandle}
          handleStatus={handleStatus}
          setHandleStatus={setHandleStatus}
          handleSuggestions={handleSuggestions}
          existingHandle={existingBuilder?.handle ?? undefined}
          recordCount={includedCount}
          saving={saving}
          onComplete={onAccountComplete}
          onBack={() => setStep("work")}
        />
      )}
    </FocusShell>
  );
}
