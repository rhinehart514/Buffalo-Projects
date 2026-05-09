"use client";

import { AnimatePresence, m } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { SoloDashboard } from "./components/SoloDashboard";
import { useDashboardData } from "./hooks/useDashboardData";

import { Button, Skeleton } from "@/components/ui-next";
import { butterTransition } from "@/lib/animations";

export function DashboardScreen() {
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
    launches,
    campaigns,
    responseEvents,
    projectUpdates,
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
          <p className="mt-3 text-sm text-foreground-secondary">
            We couldn&apos;t load your dashboard. Please try again.
          </p>
          <Button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6"
            size="lg"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (viewState === "loading") {
    return (
      <div className="flex flex-col text-foreground">
        <div className="max-w-[1100px] px-4 py-8 sm:px-8 md:pl-24">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
            {/* Left column */}
            <div className="flex flex-col gap-6">
              <div className="flex gap-3">
                <Skeleton variant="card" className="h-10 w-32" />
                <Skeleton variant="card" className="h-10 w-24" />
                <Skeleton variant="card" className="h-10 w-28" />
              </div>
              <Skeleton variant="card" className="h-64" />
              <Skeleton variant="card" className="h-48" />
            </div>
            {/* Right column */}
            <div className="flex flex-col gap-6">
              <Skeleton variant="card" className="h-52" />
              <Skeleton variant="card" className="h-14" />
              <Skeleton variant="card" className="h-14" />
              <Skeleton variant="card" className="h-14" />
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
          <p className="mt-3 text-sm text-foreground-secondary">
            You need to be signed in to access your dashboard.
          </p>
          <Button asChild className="mt-6" size="lg">
            <Link href="/signin">Sign in</Link>
          </Button>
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
          <p className="mt-3 text-sm text-foreground-secondary">
            Head to settings to complete your profile and start using your
            dashboard.
          </p>
          <Button asChild className="mt-6" size="lg">
            <Link href="/app/settings">Go to settings</Link>
          </Button>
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
          <p className="mt-3 text-sm text-foreground-secondary">
            Your builder profile couldn&apos;t be loaded.
          </p>
          <Button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6"
            size="lg"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // Everyone gets the same dashboard: profile and project-proof cockpit.
  // Cohort-specific features (pods, curriculum) show as cards within it.
  return (
    <AnimatePresence mode="wait">
      <m.div
        key="dashboard"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={butterTransition}
      >
        <SoloDashboard
          builder={builder}
          milestones={milestones}
          opportunities={opportunities}
          projects={projects}
          launches={launches}
          campaigns={campaigns}
          responseEvents={responseEvents}
          projectUpdates={projectUpdates}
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
