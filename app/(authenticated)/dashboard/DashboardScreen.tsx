"use client";

import { AnimatePresence, m } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { SoloDashboard } from "./components/SoloDashboard";
import { useDashboardData } from "./hooks/useDashboardData";

import { butterTransition } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";

export function DashboardScreen() {
  const { user } = useAuthStore();
  const searchParams = useSearchParams();
  const toastShown = useRef(false);

  // Show toast for GitHub OAuth callback results
  useEffect(() => {
    if (toastShown.current) {
      return;
    }
    const github = searchParams.get("github");
    if (github === "connected") {
      toast.success("GitHub connected! Your dashboard is updating.");
      toastShown.current = true;
    } else if (github === "error") {
      const reason = searchParams.get("reason");
      const messages: Record<string, string> = {
        missing_params: "GitHub didn't send the right data. Try again.",
        expired: "Connection timed out. Please try again.",
        not_configured: "GitHub OAuth is not configured on this server.",
        token_failed: "Couldn't get access from GitHub. Try again.",
        builder_not_found: "Your builder profile wasn't found.",
        fetch_failed: "Couldn't fetch your GitHub data. Try again.",
      };
      toast.error(messages[reason ?? ""] || "GitHub connection failed.");
      toastShown.current = true;
    }
  }, [searchParams]);

  const {
    viewState,
    setViewState,
    builder,
    projects,
    setProjects,
    milestones,
    opportunities,
    vouches,
    workEntries,
    fetchData,
  } = useDashboardData();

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
      <div className="flex flex-col text-foreground">
        <div className="mx-auto max-w-6xl w-full px-6 py-10 md:px-8 md:py-14">
          <div className="animate-pulse space-y-6">
            <div className="space-y-2">
              <div className="h-7 w-48 rounded bg-zinc-800" />
              <div className="h-4 w-64 rounded bg-zinc-800" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 h-40 rounded-xl bg-zinc-800" />
              <div className="h-40 rounded-xl bg-zinc-800" />
              <div className="lg:col-span-2 h-48 rounded-xl bg-zinc-800" />
              <div className="h-36 rounded-xl bg-zinc-800" />
              <div className="h-32 rounded-xl bg-zinc-800" />
              <div className="h-32 rounded-xl bg-zinc-800" />
              <div className="h-32 rounded-xl bg-zinc-800" />
            </div>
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
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Finish setting up your builder profile
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Head to settings to complete your profile and start using your
            dashboard.
          </p>
          <Link
            href="/dashboard/settings"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Go to settings
          </Link>
        </div>
      </div>
    );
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

  // Everyone gets the same dashboard — project page cockpit.
  // Cohort-specific features (pods, curriculum) show as cards within it.
  return (
    <AnimatePresence mode="wait">
      <m.div
        key="dashboard"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={butterTransition}
      >
        <SoloDashboard
          builder={builder}
          displayName={displayName}
          milestones={milestones}
          opportunities={opportunities}
          projects={projects}
          vouches={vouches}
          workEntries={workEntries}
          justConnectedGithub={searchParams.get("github") === "connected"}
          onProjectsUpdated={(imported) =>
            setProjects((prev) => [...prev, ...imported])
          }
        />
      </m.div>
    </AnimatePresence>
  );
}
