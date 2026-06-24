"use client";

import { useReducedMotion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { BeatBecome } from "./BeatBecome";
import { parseBecomeFixture, type BecomeFixture } from "./becomeFixture";
import { JoinAccountStep } from "./JoinAccountStep";
import { JoinCohortIntentStep } from "./JoinCohortIntentStep";
import { JoinDropStep } from "./JoinDropStep";
import {
  JOIN_DRAFT_KEY as DRAFT_KEY,
  projectBodyFromCandidate,
  type JoinCandidate,
  type JoinDraft,
} from "./JoinShared";
import { JoinTokenInvite } from "./JoinTokenInvite";
import {
  candidatesToRawItems,
  useSynthesisSession,
  type ProjectCuration,
  type SavePlanProject,
} from "./synthesisSession";

import { AuthTextLink, FocusShell } from "@/components/auth/FocusShell";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { ROOMS } from "@/data/buffalo-events";
import { VT_RECORD } from "@/lib/continuity";
import { suggestHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";
import type { SkillLevel } from "@/types/domain";
import { logger } from "@/utils/logger";

interface ExistingBuilderSummary {
  handle?: string | null;
  defaultProjectId?: string | null;
}

type AccountState =
  | "anonymous"
  | "checking"
  | "complete" // account + a work page already exist → nothing to do here
  | "active"; // run the paste-first flow

// The moments of the cold-start flow. One shell, no chrome flip. Cohort-first
// (2026-06-24): the flow leads with INTENT — "find your room" — before the
// record. Then DROP one input → BECOME the live read + curate once → KEEP the
// only form. INTENT is skipped for the bare-account door (invites, ?start).
type Phase = "intent" | "drop" | "become" | "account";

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
  // D — one funnel: /signup folds into /join. `start=account` enters at the
  // claim step directly (the bare "just make an account" intent, e.g. invites),
  // and `redirect` is the post-claim return path the old /signup honored.
  const startAccount = searchParams.get("start") === "account";
  const redirectParam = searchParams.get("redirect");
  const safeRedirect =
    redirectParam &&
    redirectParam.startsWith("/") &&
    !redirectParam.startsWith("//")
      ? redirectParam
      : null;
  // Lead with the room (cohort-first). The bare-account door (?start=account,
  // invites) has no cohort intent — it enters straight at the claim step.
  const initialPhase: Phase = startAccount ? "account" : "intent";
  const reducedMotion = useReducedMotion() ?? false;
  const { user, loading: authLoading, initialized } = useAuthStore();

  const [phase, setPhase] = useState<Phase>(initialPhase);
  // A — collapse the landing→join seam: a seeded arrival (came through the
  // landing composer) auto-advances into synthesis once its sources finish
  // parsing, so the visitor never faces a second "review + Build" screen.
  const [autoBuild, setAutoBuild] = useState(false);
  const [handle, setHandle] = useState("");
  // Optional display name from the claim step — without it every email
  // signup's public page is headlined by a title-cased handle.
  const [displayName, setDisplayName] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [accountState, setAccountState] = useState<AccountState>("checking");
  const [existingBuilder, setExistingBuilder] =
    useState<ExistingBuilderSummary | null>(null);

  const [candidates, setCandidatesState] = useState<JoinCandidate[]>([]);
  // Legacy-save primary: never set by DROP (curation lives on BECOME now). It is
  // restored from a draft for back-compat; the legacy save falls back to the
  // first included item when null.
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [eventRef, setEventRef] = useState<string | null>(refParam);
  const [saving, setSaving] = useState(false);

  // ── Cohort intent (the "find your room" step) ────────────────────────
  // Match signals captured before the record. Written as a Membership
  // application in one pass once auth exists (submitCohortApplication).
  const [currentBuild, setCurrentBuild] = useState("");
  const [stuckOn, setStuckOn] = useState("");
  const [wantToLearnNext, setWantToLearnNext] = useState("");
  const [skillLevel, setSkillLevel] = useState<SkillLevel>("some");

  // ── Synthesis session state ──────────────────────────────────────────
  const session = useSynthesisSession();
  // The honesty-valve answer carried forward from BECOME (sharpens, never
  // invents).
  const [questionAnswer, setQuestionAnswer] = useState("");
  // The curated plan, captured when BECOME hands off so the save path is
  // deterministic even if the session re-renders.
  const savePlanRef = useRef<SavePlanProject[] | null>(null);

  // Once the visitor is moving through the flow (build clicked, account
  // submitting), auth-state changes (signUp mid-flow) must not re-route them.
  const flowStartedRef = useRef(false);

  // Set once a save has succeeded. Idempotency guard: the record is persisted
  // exactly once. Without this, a flow that returns to DROP after account
  // creation (e.g. a remount that drops flowStartedRef) re-presents the build
  // CTA, and a second click mints a DUPLICATE project. Never save twice.
  const savedRef = useRef(false);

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

  // Persist the draft as it changes. An event ref persists even with zero
  // candidates so OAuth round-trips (whose returnTo drops ?ref) keep
  // attribution.
  useEffect(() => {
    try {
      if (candidates.length === 0 && !eventRef) {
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
      // Mid-flow auth transitions (signUp flips the store's loading flag)
      // must not unmount the account form into the checking screen.
      if (!flowStartedRef.current) {
        setAccountState("checking");
      }
      return;
    }

    if (!user) {
      setExistingBuilder(null);
      setAccountState("anonymous");
      if (!flowStartedRef.current) {
        setPhase(initialPhase);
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
            setPhase("drop");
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
        // work page yet → resume on DROP. A finished page → done, UNLESS a
        // collected draft is waiting (e.g. pasted anonymously, then signed in
        // to an existing account) — never silently eat a draft.
        const pendingDraft = readDraft();
        if (
          hasFinishedOnboarding(builder) &&
          !justConnectedGithub &&
          !(pendingDraft && pendingDraft.candidates.length > 0)
        ) {
          setAccountState("complete");
        } else {
          setAccountState("active");
          setPhase(initialPhase);
        }
      } catch {
        if (active) {
          setExistingBuilder(null);
          setAccountState("active");
          setPhase("drop");
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user, authLoading, initialized, justConnectedGithub, initialPhase]);

  // ── SAVE: the legacy (non-synthesis) path ────────────────────────────
  // Used when synthesis is unavailable/failed/skipped, or for a returning
  // builder. The lead work creates the builder's default work page, the rest
  // become additional projects, and an event arrival is logged as a claim.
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

        const hasDefaultProject = Boolean(existingBuilder?.defaultProjectId);
        const primary = hasDefaultProject
          ? null
          : (included.find((c) => c.id === primaryId) ?? included[0]!);
        const rest = included.filter((c) => c.id !== primary?.id);

        // Primary goes through /api/builder so it becomes the default work
        // page (sets defaultProjectId + first work entry).
        let primaryProjectId: string | null = null;
        if (primary) {
          const primaryRes = await fetch("/api/builder", {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({
              handle: claimedHandle,
              ...(displayName.trim() ? { name: displayName.trim() } : {}),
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
            if (primaryRes.status === 409) {
              setHandleStatus("taken");
              setPhase("account");
              toast.error(
                d.error ?? "That handle was just taken — pick another.",
              );
            } else {
              toast.error(d.error ?? "Couldn't save your record.");
            }
            setSaving(false);
            return;
          }

          // The lead's evidence links would otherwise be lost — POST
          // /api/builder doesn't carry them. Attach via the project PUT.
          const evidence = (primary.artifact.evidenceLinks ?? []).filter(
            Boolean,
          );
          if (primaryProjectId && evidence.length > 0) {
            await fetch(`/api/builder/projects/${primaryProjectId}`, {
              method: "PUT",
              headers: authHeaders,
              body: JSON.stringify({
                evidenceBindings: { customUrls: evidence },
              }),
            }).catch((err) =>
              logger.error("Lead evidence attach failed:", err),
            );
          }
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
        const failedIds = new Set(
          rest
            .filter((_, i) => {
              const r = results[i]!;
              return (
                r.status === "rejected" ||
                (r.status === "fulfilled" && !r.value.ok)
              );
            })
            .map((c) => c.id),
        );

        // Event arrival → a claim row for manual review (existing GTM
        // collection; nothing renders publicly from this).
        if (event && authUser?.email) {
          try {
            const claimRes = await fetch("/api/events/claim", {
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
            if (!claimRes.ok) {
              logger.warn(
                `Event claim not recorded (${claimRes.status}) for ${event.id}`,
              );
            }
          } catch (err) {
            logger.error("Event claim from join failed:", err);
          }
        }

        if (failedIds.size > 0) {
          // Keep what failed (plus anything the builder excluded) so retry
          // is one click — never destroy work the save couldn't land.
          setCandidatesState((current) =>
            current.filter(
              (c) =>
                failedIds.has(c.id) || !included.some((i) => i.id === c.id),
            ),
          );
          setSaving(false);
          toast.warning(
            `Saved ${included.length - failedIds.size} of ${included.length}. The rest are still here — try saving again.`,
          );
          return;
        }

        toast.success(
          `Saved ${included.length} work item${included.length === 1 ? "" : "s"} privately.`,
        );
        // The record is now persisted. Clear BOTH the stored draft AND the
        // in-memory candidates so the persist-on-change effect can't re-write
        // the draft, and a return to DROP has nothing to re-submit. savedRef
        // blocks any further save outright.
        savedRef.current = true;
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          // Non-fatal.
        }
        setCandidatesState([]);
        setPrimaryId(null);
        setEventRef(null);
        router.push(
          safeRedirect ??
            (primaryProjectId ? `/app/${primaryProjectId}` : "/app"),
        );
      } catch (err) {
        logger.error("Record save failed:", err);
        toast.error("Couldn't save your record. Try again.");
        setSaving(false);
      }
    },
    [
      candidates,
      primaryId,
      event,
      router,
      existingBuilder,
      displayName,
      safeRedirect,
    ],
  );

  // ── SAVE: the synthesized (curated) path ─────────────────────────────
  // Persists the curated SynthesisResult. The persistence contract (the
  // workspace reader matches this exactly):
  //   • The featured project (top foreground) → POST /api/builder → the default
  //     work page + first work entry; then PUT curation:"featured", order:0.
  //   • Each other project → POST /api/builder/projects (curation + order); its
  //     remaining source items → POST /api/builder/work-entries.
  const saveSynthesizedRecord = useCallback(
    async (claimedHandle: string, plan: SavePlanProject[]) => {
      if (plan.length === 0) {
        toast.error("Push at least one project forward to continue.");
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

        // Onboarding default privacy is private — public is always a later,
        // deliberate step (the privacy promise). Work entries inherit it.
        const PRIVACY = "private" as const;
        const VISIBILITY = "private" as const;

        // Write the work entries for a project's source items beyond a lead one
        // already created by /api/builder. Each item is its own provenance.
        const writeWorkEntries = async (
          projectId: string,
          items: SavePlanProject["sourceItems"],
        ) => {
          await Promise.allSettled(
            items.map((item) =>
              fetch("/api/builder/work-entries", {
                method: "POST",
                headers: authHeaders,
                body: JSON.stringify({
                  title: item.title.slice(0, 200),
                  projectId,
                  visibility: VISIBILITY,
                  ...(item.sourceUrl ? { sourceUrl: item.sourceUrl } : {}),
                }),
              }),
            ),
          );
        };

        const featured = plan.find((p) => p.curation === "featured");
        const rest = plan.filter((p) => p.curation !== "featured");
        const hasDefaultProject = Boolean(existingBuilder?.defaultProjectId);

        let primaryProjectId: string | null = null;

        // 1) The featured project becomes the default work page (unless the
        //    builder already has one — then it saves as a normal project).
        if (featured && !hasDefaultProject) {
          const leadItem = featured.sourceItems[0];
          const primaryRes = await fetch("/api/builder", {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({
              handle: claimedHandle,
              ...(displayName.trim() ? { name: displayName.trim() } : {}),
              mode: "solo",
              ownershipIntent: "owned",
              projectTitle: featured.title,
              projectDescription: featured.description,
              artifact: {
                type: leadItem?.type ?? "text",
                title: featured.title,
                description: featured.description,
                sourceUrl: leadItem?.sourceUrl,
                rawInput: featured.title,
                metadata: leadItem?.metadata,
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
            if (primaryRes.status === 409) {
              setHandleStatus("taken");
              setPhase("account");
              toast.error(
                d.error ?? "That handle was just taken — pick another.",
              );
            } else {
              toast.error(d.error ?? "Couldn't save your record.");
            }
            setSaving(false);
            return;
          }

          // Tag the featured tier + order, and bind the lead's evidence links.
          if (primaryProjectId) {
            const evidence = (featured.sourceItems ?? [])
              .flatMap((i) => i.evidenceLinks ?? [])
              .filter(Boolean);
            await fetch(`/api/builder/projects/${primaryProjectId}`, {
              method: "PUT",
              headers: authHeaders,
              body: JSON.stringify({
                curation: "featured",
                order: 0,
                ...(evidence.length > 0
                  ? { evidenceBindings: { customUrls: evidence } }
                  : {}),
              }),
            }).catch((err) =>
              logger.error("Featured tier/evidence attach failed:", err),
            );
            // The lead source item already produced the first work entry via
            // /api/builder; write the rest as additional provenance.
            await writeWorkEntries(
              primaryProjectId,
              featured.sourceItems.slice(1),
            );
          }
        } else if (featured && hasDefaultProject) {
          // A returning builder: the featured project is just another project.
          rest.unshift(featured);
        }

        // 2) The remaining projects (foreground rest + quiet) — each a project
        //    create carrying its curation tier + order, then its work entries.
        const created = await Promise.allSettled(
          rest.map(async (p) => {
            const leadItem = p.sourceItems[0];
            const res = await fetch("/api/builder/projects", {
              method: "POST",
              headers: authHeaders,
              body: JSON.stringify({
                title: p.title,
                description: p.description,
                privacy: PRIVACY,
                curation: p.curation,
                order: p.order,
                ...(leadItem?.type === "github" && leadItem.sourceUrl
                  ? { githubRepoUrl: leadItem.sourceUrl }
                  : leadItem?.sourceUrl
                    ? { projectUrl: leadItem.sourceUrl }
                    : {}),
                primarySkills: (leadItem?.metadata?.topics ?? []).slice(0, 8),
                evidenceBindings: {
                  customUrls: p.sourceItems
                    .flatMap((i) => i.evidenceLinks ?? [])
                    .filter(Boolean),
                },
              }),
            });
            if (!res.ok) {
              throw new Error(`project create failed (${res.status})`);
            }
            const data = (await res.json().catch(() => ({}))) as {
              project?: { id?: string };
            };
            const projectId = data.project?.id;
            if (projectId) {
              await writeWorkEntries(projectId, p.sourceItems);
            }
            return projectId;
          }),
        );

        const failed = created.filter((r) => r.status === "rejected").length;

        // Event arrival → a claim row for manual review.
        if (event && authUser?.email) {
          fetch("/api/events/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              relationship: "started_project",
              context: "join-ref",
              handle: claimedHandle,
              email: authUser.email,
              eventId: event.id,
              eventName: event.name,
              note: `join?ref=${event.id} — synthesized ${plan.length} project(s)`,
            }),
          }).catch((err) => logger.error("Event claim failed:", err));
        }

        // Persisted. Clear stored draft AND in-memory state, and latch savedRef
        // so a remount-to-DROP can never re-submit and mint a duplicate.
        savedRef.current = true;
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          // Non-fatal.
        }
        setCandidatesState([]);
        setPrimaryId(null);
        setEventRef(null);

        if (failed > 0) {
          toast.warning(
            `Saved your record. ${failed} project${failed === 1 ? "" : "s"} didn't land — add ${failed === 1 ? "it" : "them"} from your workspace.`,
          );
        } else {
          // Echo the reveal forward — the payoff names what just became real,
          // it doesn't evaporate into a generic notification.
          const line = session.result?.identity?.throughLine?.trim();
          toast.success(
            line
              ? `Your record is yours — "${line}" Saved privately.`
              : "Your record is yours — saved privately.",
          );
        }
        router.push(
          safeRedirect ??
            (primaryProjectId ? `/app/${primaryProjectId}` : "/app"),
        );
      } catch (err) {
        logger.error("Synthesized save failed:", err);
        toast.error("Couldn't save your record. Try again.");
        setSaving(false);
      }
    },
    [existingBuilder, displayName, event, router, safeRedirect, session],
  );

  // ── SAVE: the bare-account path (D — folded-in /signup) ───────────────
  // No work to keep yet — the visitor came through the "just make an account"
  // door (nav Sign up, an invite, the landing escape hatch). Create the builder
  // with the chosen handle and return them to where they were headed.
  const saveBareAccount = useCallback(
    async (claimedHandle: string) => {
      setSaving(true);
      try {
        const { getAuth } = await import("firebase/auth");
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          toast.error("Sign in required.");
          setSaving(false);
          return;
        }
        const res = await fetch("/api/builder", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            handle: claimedHandle,
            ...(displayName.trim() ? { name: displayName.trim() } : {}),
            mode: "solo",
          }),
        });
        if (!res.ok) {
          setSaving(false);
          if (res.status === 409) {
            setHandleStatus("taken");
            toast.error("That handle was just taken — pick another.");
          } else {
            toast.error("Couldn't finish setting up your account. Try again.");
          }
          return;
        }
        savedRef.current = true;
        router.push(safeRedirect ?? "/app");
      } catch (err) {
        logger.error("Bare account creation failed:", err);
        toast.error("Couldn't reach the server. Try again.");
        setSaving(false);
      }
    },
    [displayName, router, safeRedirect],
  );

  // ── Cohort application (non-blocking side-write) ─────────────────────
  // Writes the Membership from the captured intent signals AFTER the account
  // exists (cohort-apply requires auth). Fire-and-forget: a failure here never
  // costs the builder their record — they're already saved and routed.
  const submitCohortApplication = useCallback(async () => {
    // Mirror the server contract: the two load-bearing signals are required.
    if (!currentBuild.trim() || !stuckOn.trim()) {
      return;
    }
    try {
      const { getAuth } = await import("firebase/auth");
      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch("/api/cohort-apply", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          signals: {
            currentBuild: currentBuild.trim().slice(0, 500),
            stuckOn: stuckOn.trim().slice(0, 500),
            wantToLearnNext: wantToLearnNext.trim().slice(0, 500),
            skillLevel,
          },
          source: eventRef ? `event:${eventRef}` : "join",
        }),
      });
      if (!res.ok) {
        logger.warn(`Cohort application not recorded (${res.status}).`);
      }
    } catch (err) {
      logger.error("Cohort application from join failed:", err);
    }
  }, [currentBuild, stuckOn, wantToLearnNext, skillLevel, eventRef]);

  // ── Phase transitions ────────────────────────────────────────────────

  // INTENT → DROP: the room signals are captured in state; carry on to the
  // record. Skipping leaves the signals empty, so no application is written.
  const onIntentContinue = useCallback(() => setPhase("drop"), []);
  const onIntentSkip = useCallback(() => setPhase("drop"), []);

  // DROP → BECOME: fire synthesis and enter the live read. The fetch runs WHILE
  // the assembly plays (honest latency — the left column shows the real items
  // already parsed). No slider, no intent: the engine uses the honest
  // work-weight register. A returning builder with a handle skips the show and
  // saves straight away (their record exists — synthesis is cold-start wow).
  const onBuild = useCallback(() => {
    // Already saved this session → the record exists; go to the workspace, never
    // re-run a save (that path mints duplicates).
    if (savedRef.current) {
      router.push("/app");
      return;
    }
    flowStartedRef.current = true;
    if (user && existingBuilder?.handle) {
      void saveRecord(existingBuilder.handle);
      return;
    }
    const rawItems = candidatesToRawItems(candidates);
    if (rawItems.length === 0) {
      toast.error("Add at least one work item to continue.");
      return;
    }
    session.run(rawItems);
    setPhase("become");
  }, [user, existingBuilder, saveRecord, candidates, session, router]);

  // BECOME → KEEP (curated): capture the curated plan for the save. The
  // honesty-valve answer (the one sentence a thin-record builder is asked to
  // write) is threaded into the featured project's description so it is kept,
  // not discarded — it sharpens the lead work, never invents new work.
  const onClaim = useCallback(() => {
    const plan = session.toSavePlan();
    const answer = questionAnswer.trim();
    if (answer && plan.length > 0) {
      const featured = plan.find((p) => p.curation === "featured") ?? plan[0]!;
      featured.description = featured.description
        ? `${featured.description} ${answer}`
        : answer;
    }
    savePlanRef.current = plan;
    setPhase("account");
  }, [session, questionAnswer]);

  // BECOME → KEEP (by hand): skip the show / engine down. No plan captured, so
  // the legacy save runs over the raw candidates — work is never lost.
  const onSkipBecome = useCallback(() => {
    savePlanRef.current = null;
    setPhase("account");
  }, []);

  // DROP → KEEP directly: "nothing to show yet, just claim a handle". No plan,
  // no candidates → the bare-account save runs on completion.
  const onSkipToAccount = useCallback(() => {
    savePlanRef.current = null;
    setPhase("account");
  }, []);

  const onAccountComplete = useCallback(() => {
    if (savedRef.current) {
      router.push(safeRedirect ?? "/app");
      return;
    }
    flowStartedRef.current = true;
    // Write the cohort application alongside the record (non-blocking). Auth
    // exists now, so the Membership lands; an empty/skipped intent is a no-op.
    void submitCohortApplication();
    const plan = savePlanRef.current;
    const included = candidates.filter((c) => c.included && c.title.trim());
    if (plan && plan.length > 0) {
      void saveSynthesizedRecord(handle, plan);
    } else if (included.length > 0) {
      void saveRecord(handle);
    } else {
      // No work collected — the folded-in bare-account path (D).
      void saveBareAccount(handle);
    }
  }, [
    saveSynthesizedRecord,
    saveRecord,
    saveBareAccount,
    submitCohortApplication,
    handle,
    candidates,
    router,
    safeRedirect,
  ]);

  // A — fire synthesis automatically for a seeded landing arrival. JoinDropStep
  // reports once the landing's sources have parsed; with at least one item in
  // the record we advance into BECOME without a manual "Build my record" click.
  // If the seeds produced nothing, control returns to the visitor.
  useEffect(() => {
    if (!autoBuild || phase !== "drop") {
      return;
    }
    setAutoBuild(false);
    if (candidates.length > 0 && !savedRef.current) {
      onBuild();
    }
  }, [autoBuild, phase, candidates, onBuild]);

  // Token invite flow is preserved unchanged.
  if (token) {
    return <JoinTokenInvite token={token} />;
  }

  // Local/dev render path: inject a canned reveal through the REAL BeatBecome,
  // in the REAL shell, with no LLM keys — so every BECOME state is screenshot-
  // judgeable. Inert unless `?become=fixture…` is present.
  const fixture = parseBecomeFixture(searchParams.get("become"));
  if (fixture) {
    return (
      <BecomeFixtureScreen fixture={fixture} reducedMotion={reducedMotion} />
    );
  }

  if (accountState === "checking") {
    return (
      <FocusShell>
        <div
          className="flex flex-col items-center gap-3 py-6 text-center"
          role="status"
          aria-live="polite"
        >
          <span
            aria-hidden
            className="size-5 animate-spin rounded-full border-2 border-border border-t-foreground-secondary"
          />
          <p className="text-[14px] text-foreground-secondary">
            Checking your account…
          </p>
        </div>
      </FocusShell>
    );
  }

  if (accountState === "complete") {
    return (
      <FocusShell>
        <div className="flex flex-col gap-2 py-4 text-center">
          <p className="eyebrow text-foreground-tertiary">You&apos;re set</p>
          <p className="text-[17px] font-semibold leading-snug text-foreground">
            Your record is already yours.
          </p>
          <p className="mx-auto max-w-[34ch] text-[13px] leading-5 text-foreground-secondary">
            Pick up where you left off — add work, shape it, and publish when
            you&apos;re ready.
          </p>
          <AuthTextLink href="/app" className="mt-2 block text-[13px]">
            Open your workspace &rarr;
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

  // One shell across all three moments — the register never flips (the old
  // full-bleed theater overlay is gone). DROP is the centered hero that
  // continues the landing; BECOME opens wide for the read; KEEP is the form.
  const shellWidth = phase === "become" ? 880 : phase === "drop" ? 680 : 560;

  return (
    <FocusShell
      align={phase === "drop" ? "center" : "top"}
      variant={phase === "account" ? "card" : "band"}
      maxWidth={shellWidth}
      // CONTINUITY: receive the landing record preview's morph. The preview
      // frame (LandingComposer) carries the same VT_RECORD name, so it
      // persists and grows into the join surface instead of hard-cutting.
      vtName={VT_RECORD}
      cardClassName="border-border"
      fineprint={
        phase === "drop" ? (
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
        ) : undefined
      }
    >
      {phase === "intent" && (
        <JoinCohortIntentStep
          currentBuild={currentBuild}
          setCurrentBuild={setCurrentBuild}
          stuckOn={stuckOn}
          setStuckOn={setStuckOn}
          skillLevel={skillLevel}
          setSkillLevel={setSkillLevel}
          wantToLearnNext={wantToLearnNext}
          setWantToLearnNext={setWantToLearnNext}
          onContinue={onIntentContinue}
          onSkip={onIntentSkip}
          saving={saving}
        />
      )}

      {phase === "drop" && (
        <JoinDropStep
          mode={user ? "authed" : "anonymous"}
          candidates={candidates}
          setCandidates={setCandidates}
          eventName={event?.name ?? null}
          justConnectedGithub={justConnectedGithub}
          onBuild={onBuild}
          onSeedsParsed={() => setAutoBuild(true)}
          onSkipToAccount={onSkipToAccount}
          building={saving}
        />
      )}

      {phase === "become" && (
        <BeatBecome
          status={session.status}
          projects={session.result?.projects ?? []}
          rawItems={candidatesToRawItems(candidates)}
          identity={session.result?.identity ?? null}
          curation={session.curation}
          framings={session.framings}
          reducedMotion={reducedMotion}
          name={displayName}
          handle={handle}
          questionAnswer={questionAnswer}
          onAnswerChange={setQuestionAnswer}
          onTier={session.setTier}
          onFraming={session.setFraming}
          fetchFraming={session.fetchFraming}
          onReorder={session.reorderForeground}
          onClaim={onClaim}
          onSkip={onSkipBecome}
        />
      )}

      {phase === "account" && (
        <JoinAccountStep
          name={displayName}
          setName={setDisplayName}
          handle={handle}
          setHandle={setHandle}
          handleStatus={handleStatus}
          setHandleStatus={setHandleStatus}
          handleSuggestions={handleSuggestions}
          existingHandle={existingBuilder?.handle ?? undefined}
          recordCount={
            savePlanRef.current?.length
              ? savePlanRef.current.reduce(
                  (n, p) => n + Math.max(1, p.sourceItems.length),
                  0,
                )
              : includedCount
          }
          throughLine={
            savePlanRef.current?.length
              ? (session.result?.identity?.throughLine ?? undefined)
              : undefined
          }
          featuredTitle={
            savePlanRef.current?.find((p) => p.curation === "featured")
              ?.title ?? savePlanRef.current?.[0]?.title
          }
          saving={saving}
          onComplete={onAccountComplete}
          onBack={() => setPhase(savePlanRef.current ? "become" : "drop")}
        />
      )}
    </FocusShell>
  );
}

// ── BECOME fixture screen (dev/screenshot only) ────────────────────────────
// Renders the REAL BeatBecome inside the REAL FocusShell with a canned result,
// flipping from computing → its target status after the synthetic latency, so
// the reveal can be judged on the actual surface without LLM keys.
function BecomeFixtureScreen({
  fixture,
  reducedMotion,
}: {
  fixture: BecomeFixture;
  reducedMotion: boolean;
}) {
  const [status, setStatus] = useState<BecomeFixture["status"]>("computing");
  const [curation, setCuration] = useState<Record<string, ProjectCuration>>(
    () =>
      Object.fromEntries(
        (fixture.result?.projects ?? []).map((p, i) => [
          p.id,
          { tier: "foreground" as const, chosenFraming: null, order: i },
        ]),
      ),
  );
  const [questionAnswer, setQuestionAnswer] = useState("");

  useEffect(() => {
    if (!Number.isFinite(fixture.delayMs)) {
      return; // assembling: hold forever
    }
    const t = window.setTimeout(
      () => setStatus(fixture.status),
      fixture.delayMs,
    );
    return () => window.clearTimeout(t);
  }, [fixture.delayMs, fixture.status]);

  const projects = status === "ready" ? (fixture.result?.projects ?? []) : [];
  const identity =
    status === "ready" ? (fixture.result?.identity ?? null) : null;

  return (
    <FocusShell
      align="top"
      variant="band"
      maxWidth={880}
      vtName={VT_RECORD}
      cardClassName="border-border"
    >
      <BeatBecome
        status={status === "ready" ? "ready" : status}
        projects={projects}
        rawItems={fixture.rawItems}
        identity={identity}
        curation={curation}
        framings={{}}
        reducedMotion={reducedMotion}
        name="Jamie Rivera"
        handle="jamie"
        questionAnswer={questionAnswer}
        onAnswerChange={setQuestionAnswer}
        onTier={(id, tier) =>
          setCuration((c) => ({
            ...c,
            [id]: { ...(c[id] ?? { chosenFraming: null, order: 0 }), tier },
          }))
        }
        onFraming={(id, text) =>
          setCuration((c) => ({
            ...c,
            [id]: {
              ...(c[id] ?? { tier: "foreground", order: 0 }),
              chosenFraming: text,
            },
          }))
        }
        fetchFraming={() => Promise.resolve(null)}
        onReorder={(orderedIds) =>
          setCuration((c) => {
            const next = { ...c };
            orderedIds.forEach((id, i) => {
              const entry = next[id];
              if (entry) {
                next[id] = { ...entry, order: i };
              }
            });
            return next;
          })
        }
        onClaim={() => undefined}
        onSkip={() => undefined}
      />
    </FocusShell>
  );
}
