"use client";

import Link from "next/link";
import { useState } from "react";

import { IdentityCard } from "./components/IdentityCard";
import { MetricWidget } from "./components/MetricWidget";
import { OpportunityCard } from "./components/OpportunityCard";
import { PostCohortDashboard } from "./components/PostCohortDashboard";
import { PreLaunchDashboard } from "./components/PreLaunchDashboard";
import { ProjectPreview } from "./components/ProjectPreview";
import { SoloOnboarding } from "./components/SoloOnboarding";
import { ThisWeek } from "./components/ThisWeek";
import { Timeline } from "./components/Timeline";
import { useDashboardData } from "./hooks/useDashboardData";

import { useAuthStore } from "@/stores/authStore";
import type { Week } from "@/types/accelerator";
import { WEEK_CURRICULUM } from "@/types/accelerator";

export function DashboardScreen() {
  const { user } = useAuthStore();

  const {
    viewState,
    setViewState,
    builder,
    setBuilder,
    milestones,
    opportunities,
    podMembers,
    podMilestones,
    pod,
    podNewComments,
    refreshAgo,
    fetchData,
    handleSubmitMilestone,
    handleUpdateMilestone,
  } = useDashboardData();

  // Email verification banner state — must be before any early returns (Rules of Hooks)
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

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

  const handleSendVerification = async () => {
    try {
      const { getAuth, sendEmailVerification } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (currentUser) {
        await sendEmailVerification(currentUser);
        setEmailSent(true);
      }
    } catch {
      // Silently fail — non-critical
    }
  };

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
      {user?.emailVerified === false && !bannerDismissed && (
        <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-6 py-2.5">
          <p className="text-xs text-muted-foreground">
            {emailSent
              ? "Verification email sent — check your inbox."
              : "Verify your email to secure your account."}
          </p>
          <div className="flex items-center gap-2">
            {!emailSent && (
              <button
                onClick={() => void handleSendVerification()}
                className="text-xs font-medium text-primary hover:text-primary transition-colors"
              >
                Send verification email
              </button>
            )}
            <button
              onClick={() => setBannerDismissed(true)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Dismiss"
            >
              &times;
            </button>
          </div>
        </div>
      )}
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
                href="/program"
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
