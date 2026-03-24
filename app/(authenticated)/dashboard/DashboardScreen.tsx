"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { IdentityCard } from "./components/IdentityCard";
import { MetricWidget } from "./components/MetricWidget";
import { OpportunityCard } from "./components/OpportunityCard";
import { PostCohortDashboard } from "./components/PostCohortDashboard";
import { PreLaunchDashboard } from "./components/PreLaunchDashboard";
import { ProjectPreview } from "./components/ProjectPreview";
import { ThisWeek } from "./components/ThisWeek";
import { Timeline } from "./components/Timeline";

import { celebrateMilestone } from "@/lib/celebrate";
import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  Pod,
  Week,
  WeeklyMilestone,
  Opportunity,
} from "@/types/accelerator";
import { WEEK_CURRICULUM } from "@/types/accelerator";

interface PodMember {
  uid: string;
  name: string;
  handle: string;
  track: string;
  currentWeek?: number;
  [key: string]: unknown;
}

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
        toast.success(
          "Profile created! Submit your first milestone to get started.",
        );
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
    <div className="px-6 md:px-12 lg:px-20 py-16 max-w-2xl space-y-8 text-foreground">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
          Welcome to Buffalo Projects
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Set up your builder profile in 30 seconds. No invite needed.
        </p>
      </div>

      <div className="flex items-center gap-2">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-colors ${
              s <= step ? "bg-primary" : "bg-muted"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-name"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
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
              className="h-14 w-full rounded-lg border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-project"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              What are you building?
            </label>
            <input
              id="onboard-project"
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="A tool that..."
              className="h-14 w-full rounded-lg border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
          </div>
          <button
            onClick={() => setStep(2)}
            disabled={!name.trim()}
            className="h-12 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                      ? "border-primary/40 bg-primary/[0.08]"
                      : "border-border bg-card hover:border-border-hover"
                  }`}
                >
                  <p className="text-sm font-medium text-foreground">
                    {t === "builder" ? "Startup Builder" : "Operator Builder"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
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
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Tags (comma separated)
            </label>
            <input
              id="onboard-tags"
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="ai, healthcare, saas"
              className="h-14 w-full rounded-lg border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="h-12 rounded-lg border border-border px-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="h-12 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-border-hover"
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
              className="h-12 rounded-lg border border-border px-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => void handleCreate()}
              disabled={submitting || !name.trim()}
              className="h-12 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all disabled:opacity-50"
            >
              {submitting ? "Creating\u2026" : "Start building"}
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-foreground/30">
        Want more structure?{" "}
        <Link
          href="/apply"
          className="text-primary/60 hover:text-primary transition-colors"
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
  const [podMembers, setPodMembers] = useState<PodMember[]>([]);
  const [podMilestones, setPodMilestones] = useState<WeeklyMilestone[]>([]);
  const [pod, setPod] = useState<Pod | null>(null);
  const [podNewComments, setPodNewComments] = useState(0);
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [refreshAgo, setRefreshAgo] = useState("");

  // Update "time ago" label every 10 seconds
  useEffect(() => {
    if (!lastRefreshed) {
      return;
    }
    const tick = () => {
      const seconds = Math.floor((Date.now() - lastRefreshed.getTime()) / 1000);
      if (seconds < 10) {
        setRefreshAgo("Updated just now");
      } else if (seconds < 60) {
        setRefreshAgo(`Updated ${seconds}s ago`);
      } else {
        setRefreshAgo(`Updated ${Math.floor(seconds / 60)}m ago`);
      }
    };
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [lastRefreshed]);

  // Compute new-comment count from pod milestones
  useEffect(() => {
    if (!pod || podMilestones.length === 0) {
      return;
    }
    const key = `buffalo-pod-seen-${pod.id}`;
    const stored = localStorage.getItem(key);
    const lastSeen = stored ? Number(stored) : 0;
    if (!lastSeen) {
      return;
    }
    let total = 0;
    for (const m of podMilestones) {
      if (!m.comments) {
        continue;
      }
      for (const c of m.comments) {
        if (!c.createdAt) {
          continue;
        }
        const ts =
          c.createdAt instanceof Date
            ? c.createdAt.getTime()
            : new Date(String(c.createdAt)).getTime();
        if (!isNaN(ts) && ts > lastSeen) {
          total++;
        }
      }
    }
    setPodNewComments(total);
  }, [pod, podMilestones]);

  const fetchData = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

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

      const parallelFetches: Promise<Response | null>[] = [
        fetch("/api/builder/milestones", { headers, signal }).catch(() => null),
        fetch("/api/opportunities", { headers, signal }).catch(() => null),
      ];

      // Fetch pod data if builder has a pod
      if (builderData.builder.podId) {
        parallelFetches.push(
          fetch("/api/pod", { headers, signal }).catch(() => null),
        );
      }

      const [milestonesRes, oppsRes, podRes] =
        await Promise.all(parallelFetches);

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

      if (podRes?.ok) {
        const podData = (await podRes.json()) as {
          pod: Pod | null;
          members: PodMember[];
          milestones: WeeklyMilestone[];
        };
        setPod(podData.pod);
        setPodMembers(podData.members ?? []);
        setPodMilestones(podData.milestones ?? []);
      }

      setViewState("dashboard");
      setLastRefreshed(new Date());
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

  // Periodic 60-second silent refresh
  useEffect(() => {
    if (viewState !== "dashboard") {
      return;
    }

    refreshIntervalRef.current = setInterval(() => {
      void fetchData();
    }, 60000);

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, [viewState, fetchData]);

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

      const week = (
        builder.mode === "solo"
          ? Math.min(milestones.length + 1, 5)
          : (builder.currentWeek ?? 1)
      ) as Week;

      // Optimistic update: add milestone to local state immediately
      const optimisticMilestone: WeeklyMilestone = {
        id: `${builder.uid}_week${week}`,
        builderId: builder.uid,
        podId: builder.podId ?? "",
        week,
        shipped: data.shipped,
        learned: data.learned,
        next: data.next,
        evidenceLinks: data.evidenceLinks,
        comments: [],
        submittedAt: new Date(),
      };
      const previousMilestones = milestones;
      const previousBuilder = builder;
      setMilestones((prev) => [...prev, optimisticMilestone]);

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/milestones", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ week, ...data }),
      });

      if (!res.ok) {
        // Revert optimistic update
        setMilestones(previousMilestones);
        setBuilder(previousBuilder);
        const errorData: { error?: string } | null = await res
          .json()
          .then((d: { error?: string }) => d)
          .catch(() => null);
        toast.error(
          errorData?.error ??
            "Couldn't submit your milestone. Please try again.",
        );
        return;
      }
      const result = (await res.json()) as {
        completed?: boolean;
        currentWeek?: number;
      };

      // Update builder locally if server indicates week advancement
      if (result.currentWeek && result.currentWeek !== builder.currentWeek) {
        setBuilder((prev) =>
          prev ? { ...prev, currentWeek: result.currentWeek as Week } : prev,
        );
      }
      if (result.completed) {
        setBuilder((prev) =>
          prev ? { ...prev, status: "completed" as const } : prev,
        );
        celebrateMilestone({
          week,
          handle: builder.handle,
          isCompletion: true,
        });
      } else {
        celebrateMilestone({
          week,
          handle: builder.handle,
        });
      }
    },
    [builder, milestones],
  );

  const handleUpdateMilestone = useCallback(
    async (
      week: Week,
      data: {
        shipped: string;
        learned: string;
        next: string;
        evidenceLinks: string[];
      },
    ) => {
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
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ week, ...data }),
      });

      if (!res.ok) {
        const errorData: { error?: string } | null = await res
          .json()
          .then((d: { error?: string }) => d)
          .catch(() => null);
        toast.error(
          errorData?.error ??
            "Couldn't update your milestone. Please try again.",
        );
        return;
      }

      toast.success(`Week ${week} milestone updated!`);
      await fetchData();
    },
    [builder, fetchData],
  );

  if (viewState === "error") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            We couldn&apos;t load your dashboard. Please try again.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (viewState === "loading") {
    return (
      <div className="flex flex-col text-foreground md:h-[calc(100vh-62px)] md:overflow-hidden">
        <div className="shrink-0 border-b border-border">
          <div className="h-1 bg-secondary" />
          <div className="flex items-center justify-between px-6 py-3 md:px-8">
            <div className="flex items-center gap-3">
              <div className="h-4 w-24 animate-pulse rounded bg-secondary" />
              <div className="h-4 w-16 animate-pulse rounded bg-secondary" />
            </div>
            <div className="h-5 w-20 animate-pulse rounded-full bg-secondary" />
          </div>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1fr,340px]">
          <div className="space-y-6 p-6 md:p-8">
            <div className="h-48 animate-pulse rounded-xl bg-input" />
            <div className="h-32 animate-pulse rounded-xl bg-input" />
          </div>
          <div className="space-y-6 border-t border-border p-6 md:border-l md:border-t-0">
            <div className="h-24 animate-pulse rounded-xl bg-input" />
            <div className="h-24 animate-pulse rounded-xl bg-input" />
          </div>
        </div>
      </div>
    );
  }

  if (viewState === "not-signed-in") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You need to be signed in to access your dashboard.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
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
          <h1 className="text-2xl font-bold text-foreground">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Your builder profile couldn&apos;t be loaded.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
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

  // Pre-launch state: cohort builder before the cohort starts
  const isPreLaunch = builder.mode === "cohort" && !builder.currentWeek;

  if (isPreLaunch) {
    return <PreLaunchDashboard builder={builder} displayName={displayName} />;
  }

  // Post-cohort state: completed builders see proof page management console
  const isPostCohort =
    builder.status === "completed" ||
    (builder.mode === "cohort" && milestones.length >= 5);

  if (isPostCohort) {
    return (
      <PostCohortDashboard
        builder={builder}
        displayName={displayName}
        milestones={milestones}
        opportunities={opportunities}
      />
    );
  }

  // Pod preview: determine current week milestone status per member
  const currentWeek = builder.currentWeek ?? 1;
  const podMembersWithStatus = podMembers.map((member) => {
    const hasMilestone = podMilestones.some(
      (m) => m.builderId === member.uid && m.week === currentWeek,
    );
    return { ...member, submitted: hasMilestone };
  });

  return (
    <div className="flex flex-col text-foreground selection:bg-primary/20 md:h-[calc(100vh-62px)] md:overflow-hidden">
      <IdentityCard
        builder={builder}
        milestones={milestones}
        displayName={displayName}
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1fr,340px]">
        <div className="space-y-8 overflow-y-auto p-6 md:p-8">
          {milestones.length === 0 &&
            (() => {
              const isCohort = builder.mode === "cohort";
              const welcomeWeek = builder.currentWeek ?? (1 as Week);
              const curriculum = isCohort
                ? WEEK_CURRICULUM[welcomeWeek][builder.track]
                : null;
              return (
                <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-6">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    {isCohort
                      ? `Welcome to ${builder.cohort ?? "your cohort"}!`
                      : `Welcome, ${displayName}!`}
                  </h2>
                  {isCohort && curriculum ? (
                    <>
                      <p className="mt-2 text-sm text-muted-foreground">
                        You&apos;re in Week {welcomeWeek} of 5.
                      </p>
                      <div className="mt-3 rounded-lg border border-border bg-card p-3">
                        <p className="text-xs font-mono text-primary/70 uppercase tracking-wider">
                          {curriculum.title}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {curriculum.description}
                        </p>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Submit your first milestone to start building your proof
                      page.
                    </p>
                  )}
                  <button
                    onClick={() => {
                      const form = document.getElementById("milestone-form");
                      if (form) {
                        form.scrollIntoView({ behavior: "smooth" });
                      }
                    }}
                    className="mt-4 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-foreground hover:brightness-110 transition-all"
                  >
                    {isCohort
                      ? `Submit your Week ${welcomeWeek} milestone`
                      : "Submit your first milestone"}
                  </button>
                </div>
              );
            })()}
          <ThisWeek
            builder={builder}
            milestones={milestones}
            onSubmitMilestone={handleSubmitMilestone}
            onUpdateMilestone={handleUpdateMilestone}
          />

          <MetricWidget
            builder={builder}
            onBuilderUpdate={(updated) => setBuilder(updated)}
          />

          <ProjectPreview builder={builder} milestones={milestones} />
        </div>

        <div className="space-y-8 overflow-y-auto border-t border-border bg-card p-6 md:border-l md:border-t-0 md:bg-transparent md:p-6">
          <Timeline
            builder={builder}
            milestones={milestones}
            opportunities={opportunities}
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                Around You
              </p>
              {opportunities.length > 3 && (
                <Link
                  href="/opportunities"
                  className="text-[10px] text-muted-foreground hover:text-primary transition-colors"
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
              <div className="rounded-lg border border-dashed border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">
                  No opportunities matched yet. Check back as new ones are
                  posted.
                </p>
              </div>
            )}
          </div>

          {builder.mode === "solo" ? (
            <>
              <div className="space-y-2">
                <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  Community
                </p>
                <Link
                  href="/builders"
                  className="group flex items-center justify-between rounded-lg border border-border bg-card p-4 hover:border-primary/30 hover:bg-primary/[0.04] focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none transition-all"
                >
                  <p className="text-xs text-muted-foreground group-hover:text-foreground/70 transition-colors">
                    Browse builders and their projects
                  </p>
                  <span className="text-muted-foreground group-hover:text-primary/60 transition-colors">
                    →
                  </span>
                </Link>
              </div>

              <Link
                href="/apply"
                className="block rounded-lg border border-border bg-card p-4 hover:border-primary/30 hover:bg-primary/[0.04] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.08]">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="text-primary/60"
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
                    <p className="text-xs font-medium text-muted-foreground">
                      Join a Cohort
                    </p>
                    <p className="text-[11px] text-foreground/30">
                      Pods, mentors, and Demo Day — join the next cohort
                    </p>
                  </div>
                </div>
              </Link>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Your Pod
                  </p>
                  {builder.podId && podMembers.length > 0 && (
                    <span
                      className={`text-[10px] ${
                        podMembersWithStatus.every((m) => m.submitted) &&
                        podMembersWithStatus.length > 0
                          ? "text-success"
                          : "text-muted-foreground"
                      }`}
                    >
                      {podMembersWithStatus.every((m) => m.submitted) &&
                      podMembersWithStatus.length > 0
                        ? `All ${podMembersWithStatus.length} submitted`
                        : `${podMembersWithStatus.filter((m) => m.submitted).length} of ${podMembersWithStatus.length} submitted`}
                    </span>
                  )}
                </div>
                {builder.podId && podMembers.length > 0 ? (
                  <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                    {pod?.name && (
                      <p className="text-xs font-medium text-foreground/70">
                        {pod.name}
                      </p>
                    )}
                    <div className="space-y-2">
                      {podMembersWithStatus.map((member) => (
                        <div
                          key={member.uid}
                          className="flex items-center justify-between"
                        >
                          <span className="text-xs text-muted-foreground truncate">
                            {member.name.split(" ")[0]}
                          </span>
                          <span
                            className={`text-[10px] rounded-full px-2 py-0.5 ${
                              member.submitted
                                ? "bg-success/10 text-success border border-success/20"
                                : "bg-secondary text-foreground/30 border border-border"
                            }`}
                          >
                            {member.submitted
                              ? "W" + currentWeek + " submitted"
                              : "Not yet"}
                          </span>
                        </div>
                      ))}
                    </div>
                    <Link
                      href="/dashboard/pod"
                      className="block text-center text-[11px] text-muted-foreground hover:text-primary transition-colors pt-1 border-t border-border"
                    >
                      View pod
                      {podNewComments > 0
                        ? ` (${podNewComments} new comments)`
                        : ""}{" "}
                      →
                    </Link>
                  </div>
                ) : builder.podId ? (
                  <Link
                    href="/dashboard/pod"
                    className="group flex items-center justify-between rounded-lg border border-border bg-card p-4 hover:border-primary/30 hover:bg-primary/[0.04] focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none transition-all"
                  >
                    <p className="text-xs text-muted-foreground group-hover:text-foreground/70 transition-colors">
                      View pod members & milestones
                    </p>
                    <span className="text-muted-foreground group-hover:text-primary/60 transition-colors">
                      →
                    </span>
                  </Link>
                ) : (
                  <div className="rounded-lg border border-dashed border-border bg-card p-4">
                    <p className="text-xs text-muted-foreground">
                      You&apos;ll be matched with a pod of 4-6 builders soon.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.08]">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="text-primary/60"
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
                    <p className="text-xs font-medium text-muted-foreground">
                      Pod Chat
                    </p>
                    <p className="text-[11px] text-foreground/30">
                      Coming soon — talk with your pod in real time
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Refresh indicator */}
      {refreshAgo && (
        <div className="shrink-0 border-t border-border/40 px-6 py-1.5 text-center">
          <p className="text-[10px] text-foreground/20">{refreshAgo}</p>
        </div>
      )}
    </div>
  );
}
