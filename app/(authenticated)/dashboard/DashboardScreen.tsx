"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { OpportunityCard } from "./components/OpportunityCard";
import { ProjectPreview } from "./components/ProjectPreview";
import { IdentityCard } from "./components/IdentityCard";
import { ThisWeek } from "./components/ThisWeek";
import { Timeline } from "./components/Timeline";

import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  WeeklyMilestone,
  Opportunity,
} from "@/types/accelerator";

const SEEKING_OPTIONS = [
  "internship",
  "job",
  "grant",
  "mentorship",
  "collaboration",
  "event",
  "resource",
] as const;

function SoloOnboarding({ onComplete }: { onComplete: () => void }) {
  const { user } = useAuthStore();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user?.displayName ?? "");
  const [projectTitle, setProjectTitle] = useState("");
  const [track, setTrack] = useState<"builder" | "operator">("builder");
  const [tags, setTags] = useState("");
  const [seekingTypes, setSeekingTypes] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [prefilled, setPrefilled] = useState(false);

  useEffect(() => {
    if (prefilled) {
      return;
    }
    const prefill = async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const idToken = await currentUser.getIdToken();
        const res = await fetch("/api/builder?check_application=1", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          application?: {
            name?: string;
            track?: string;
            whatToBuild?: string;
          };
        };
        if (data.application) {
          if (data.application.name) {
            setName(data.application.name);
          }
          if (
            data.application.track === "builder" ||
            data.application.track === "operator"
          ) {
            setTrack(data.application.track);
          }
          if (data.application.whatToBuild) {
            setProjectTitle(data.application.whatToBuild);
          }
        }
      } catch {
        // Pre-fill is best-effort — don't block onboarding
      } finally {
        setPrefilled(true);
      }
    };
    void prefill();
  }, [prefilled]);

  const handleCreate = async () => {
    if (!name.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }
      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          projectTitle: projectTitle.trim(),
          track,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          seekingTypes,
        }),
      });
      if (res.ok) {
        toast.success("Welcome to Buffalo Projects!");
        onComplete();
      } else {
        toast.error("Couldn\u2019t create your profile. Try again.");
      }
    } catch {
      toast.error("Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-6 md:px-12 lg:px-20 py-16 max-w-2xl space-y-8 text-white">
      <div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Welcome to Buffalo Projects
        </h1>
        <p className="mt-3 text-base text-white/50">
          Set up your builder profile in 30 seconds. No invite needed.
        </p>
      </div>

      <div className="flex items-center gap-2">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-colors ${
              s <= step ? "bg-blue-500" : "bg-white/[0.08]"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-name"
              className="text-xs font-semibold uppercase tracking-wider text-white/55"
            >
              Your name
            </label>
            <input
              id="onboard-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              required
              className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-project"
              className="text-xs font-semibold uppercase tracking-wider text-white/55"
            >
              What are you building?
            </label>
            <input
              id="onboard-project"
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="A tool that..."
              className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
            />
          </div>
          <button
            onClick={() => setStep(2)}
            disabled={!name.trim()}
            className="h-12 rounded-lg bg-blue-500 px-8 text-sm font-semibold text-white hover:brightness-110 transition-all disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/55">
              Your track
            </p>
            <div className="grid grid-cols-2 gap-3">
              {(["builder", "operator"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTrack(t)}
                  className={`rounded-lg border p-4 text-left transition-all ${
                    track === t
                      ? "border-blue-500/40 bg-blue-500/[0.08]"
                      : "border-white/[0.08] bg-white/[0.02] hover:border-white/20"
                  }`}
                >
                  <p className="text-sm font-medium text-white">
                    {t === "builder" ? "Startup Builder" : "Operator Builder"}
                  </p>
                  <p className="mt-1 text-xs text-white/40">
                    {t === "builder"
                      ? "Building a product or company"
                      : "Solving problems with tools & systems"}
                  </p>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-tags"
              className="text-xs font-semibold uppercase tracking-wider text-white/55"
            >
              Tags (comma separated)
            </label>
            <input
              id="onboard-tags"
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="ai, healthcare, saas"
              className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="h-12 rounded-lg border border-white/[0.08] px-6 text-sm text-white/50 hover:text-white transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="h-12 rounded-lg bg-blue-500 px-8 text-sm font-semibold text-white hover:brightness-110 transition-all"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/55">
              What are you looking for?
            </p>
            <div className="flex flex-wrap gap-2">
              {SEEKING_OPTIONS.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    setSeekingTypes((prev) =>
                      prev.includes(type)
                        ? prev.filter((t) => t !== type)
                        : [...prev, type],
                    )
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs capitalize transition-all ${
                    seekingTypes.includes(type)
                      ? "border-blue-500/40 bg-blue-500/15 text-blue-400"
                      : "border-white/[0.08] bg-white/[0.02] text-white/50 hover:border-white/20"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setStep(2)}
              className="h-12 rounded-lg border border-white/[0.08] px-6 text-sm text-white/50 hover:text-white transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => void handleCreate()}
              disabled={submitting || !name.trim()}
              className="h-12 rounded-lg bg-blue-500 px-8 text-sm font-semibold text-white hover:brightness-110 transition-all disabled:opacity-50"
            >
              {submitting ? "Creating\u2026" : "Start building"}
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-white/30">
        Want more structure?{" "}
        <Link
          href="/apply"
          className="text-blue-400/60 hover:text-blue-400 transition-colors"
        >
          Join a cohort
        </Link>{" "}
        for weekly sessions, pods, and Demo Day.
      </p>
    </div>
  );
}

type ViewState =
  | "loading"
  | "not-signed-in"
  | "not-builder"
  | "dashboard"
  | "error";

export function DashboardScreen() {
  const { user, loading: authLoading } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  const fetchData = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const { getAuth } = await import("firebase/auth");
      const firebaseAuth = getAuth();
      const currentUser = firebaseAuth.currentUser;
      if (!currentUser) {
        setViewState("not-signed-in");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };
      const signal = controller.signal;

      const builderRes = await fetch("/api/builder", { headers, signal });

      if (!builderRes.ok) {
        if (builderRes.status >= 500) {
          setViewState("error");
        } else {
          setViewState("not-builder");
        }
        return;
      }

      const builderData = (await builderRes.json()) as {
        builder: Builder | null;
      };

      if (!builderData.builder) {
        setViewState("not-builder");
        return;
      }

      setBuilder(builderData.builder);

      const [milestonesRes, oppsRes] = await Promise.all([
        fetch("/api/builder/milestones", { headers, signal }).catch(() => null),
        fetch("/api/opportunities", { headers, signal }).catch(() => null),
      ]);

      if (milestonesRes?.ok) {
        const milestonesData = (await milestonesRes.json()) as {
          milestones: WeeklyMilestone[];
        };
        setMilestones(milestonesData.milestones ?? []);
      } else if (milestonesRes && !milestonesRes.ok) {
        toast.error("Couldn\u2019t load milestones. Some data may be missing.");
      }

      if (oppsRes?.ok) {
        const oppsData = (await oppsRes.json()) as {
          opportunities: Opportunity[];
        };
        setOpportunities(oppsData.opportunities ?? []);
      } else if (oppsRes && !oppsRes.ok) {
        toast.error("Couldn\u2019t load opportunities.");
      }

      setViewState("dashboard");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Dashboard took too long to load. Please try again.");
      }
      setViewState("error");
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setViewState("not-signed-in");
      return;
    }
    void fetchData();
  }, [user, authLoading, fetchData]);

  const handleSubmitMilestone = useCallback(
    async (data: {
      shipped: string;
      learned: string;
      next: string;
      evidenceLinks: string[];
    }) => {
      if (!builder) {
        return;
      }
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/milestones", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          week:
            builder.mode === "solo"
              ? Math.min(milestones.length + 1, 5)
              : (builder.currentWeek ?? 1),
          ...data,
        }),
      });

      if (!res.ok) {
        toast.error("Couldn't submit your milestone. Please try again.");
        return;
      }
      const result = (await res.json()) as {
        completed?: boolean;
        currentWeek?: number;
      };
      if (result.completed) {
        toast.success("Program complete! Your proof page is live.");
      } else if (builder.mode === "solo") {
        toast.success("Milestone submitted!");
      } else {
        toast.success(`Week ${builder.currentWeek ?? 1} milestone submitted!`);
      }
      await fetchData();
    },
    [builder, milestones.length, fetchData],
  );

  if (viewState === "error") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-white/40">
            We couldn&apos;t load your dashboard. Please try again.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (viewState === "loading") {
    return (
      <div className="flex flex-col text-white md:h-[calc(100vh-62px)] md:overflow-hidden">
        <div className="shrink-0 border-b border-white/[0.06]">
          <div className="h-1 bg-white/[0.04]" />
          <div className="flex items-center justify-between px-6 py-3 md:px-8">
            <div className="flex items-center gap-3">
              <div className="h-4 w-24 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-4 w-16 animate-pulse rounded bg-white/[0.06]" />
            </div>
            <div className="h-5 w-20 animate-pulse rounded-full bg-white/[0.06]" />
          </div>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1fr,340px]">
          <div className="space-y-6 p-6 md:p-8">
            <div className="h-48 animate-pulse rounded-xl bg-white/[0.03]" />
            <div className="h-32 animate-pulse rounded-xl bg-white/[0.03]" />
          </div>
          <div className="space-y-6 border-t border-white/[0.06] p-6 md:border-l md:border-t-0">
            <div className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />
            <div className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />
          </div>
        </div>
      </div>
    );
  }

  if (viewState === "not-signed-in") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">Sign in required</h1>
          <p className="mt-3 text-sm text-white/40">
            You need to be signed in to access your dashboard.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (viewState === "not-builder") {
    return <SoloOnboarding onComplete={() => void fetchData()} />;
  }

  if (!builder) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-white/40">
            Your builder profile couldn&apos;t be loaded.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const displayName =
    user?.displayName ||
    builder.name ||
    user?.email?.split("@")[0] ||
    "Builder";

  return (
    <div className="flex flex-col text-white selection:bg-blue-400/20 md:h-[calc(100vh-62px)] md:overflow-hidden">
      <IdentityCard
        builder={builder}
        milestones={milestones}
        displayName={displayName}
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1fr,340px]">
        <div className="space-y-8 overflow-y-auto p-6 md:p-8">
          <ThisWeek
            builder={builder}
            milestones={milestones}
            onSubmitMilestone={handleSubmitMilestone}
          />

          <ProjectPreview builder={builder} milestones={milestones} />
        </div>

        <div className="space-y-8 overflow-y-auto border-t border-white/[0.06] bg-white/[0.01] p-6 md:border-l md:border-t-0 md:bg-transparent md:p-6">
          <Timeline
            builder={builder}
            milestones={milestones}
            opportunities={opportunities}
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                Around You
              </p>
              {opportunities.length > 3 && (
                <Link
                  href="/dashboard/opportunities"
                  className="text-[10px] text-white/50 hover:text-blue-400 transition-colors"
                >
                  View all →
                </Link>
              )}
            </div>
            {opportunities.length > 0 ? (
              <div className="space-y-2">
                {opportunities.slice(0, 3).map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    matchedTags={builder.tags.filter((t) =>
                      opp.tags.includes(t),
                    )}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] p-4">
                <p className="text-xs text-white/50">
                  No opportunities matched yet. Check back as new ones are
                  posted.
                </p>
              </div>
            )}
          </div>

          {builder.mode === "solo" ? (
            <>
              <div className="space-y-2">
                <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                  Community
                </p>
                <Link
                  href="/builders"
                  className="group flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.02] p-4 hover:border-blue-500/30 hover:bg-blue-500/[0.04] focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none transition-all"
                >
                  <p className="text-xs text-white/50 group-hover:text-white/70 transition-colors">
                    Browse builders and their projects
                  </p>
                  <span className="text-white/50 group-hover:text-blue-400/60 transition-colors">
                    →
                  </span>
                </Link>
              </div>

              <Link
                href="/apply"
                className="block rounded-lg border border-white/[0.06] bg-white/[0.02] p-4 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/[0.08]">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="text-blue-400/60"
                    >
                      <path
                        d="M8 2v12M2 8h12"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white/60">
                      Join a Cohort
                    </p>
                    <p className="text-[11px] text-white/30">
                      Pods, mentors, and Demo Day — join the next cohort
                    </p>
                  </div>
                </div>
              </Link>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                  Your Pod
                </p>
                {builder.podId ? (
                  <Link
                    href="/dashboard/pod"
                    className="group flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.02] p-4 hover:border-blue-500/30 hover:bg-blue-500/[0.04] focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none transition-all"
                  >
                    <p className="text-xs text-white/50 group-hover:text-white/70 transition-colors">
                      View pod members & milestones
                    </p>
                    <span className="text-white/50 group-hover:text-blue-400/60 transition-colors">
                      →
                    </span>
                  </Link>
                ) : (
                  <div className="rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] p-4">
                    <p className="text-xs text-white/50">
                      You&apos;ll be matched with a pod of 4-6 builders soon.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/[0.08]">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="text-blue-400/60"
                    >
                      <path
                        d="M2.5 3.5C2.5 2.67 3.17 2 4 2h8c.83 0 1.5.67 1.5 1.5v7c0 .83-.67 1.5-1.5 1.5H5.5L2.5 14.5V3.5Z"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                      <circle cx="5.5" cy="7" r="0.75" fill="currentColor" />
                      <circle cx="8" cy="7" r="0.75" fill="currentColor" />
                      <circle cx="10.5" cy="7" r="0.75" fill="currentColor" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white/60">
                      Pod Chat
                    </p>
                    <p className="text-[11px] text-white/30">
                      Coming soon — talk with your pod in real time
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
