"use client";

import { IconBrandGithub } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback } from "react";
import { toast } from "sonner";

import { ConnectGBPCard } from "./components/ConnectGBPCard";
import { GBPOverview } from "./components/GBPOverview";
import { GitHubOverview } from "./components/GitHubOverview";
import { LinkedInEnrichCard } from "./components/LinkedInEnrichCard";
import { LinkedInOverview } from "./components/LinkedInOverview";
import { useIntegrationsData } from "./hooks/useIntegrationsData";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl border border-border bg-card ${className ?? ""}`}
    />
  );
}

function ConnectGitHubCard() {
  const [connecting, setConnecting] = useState(false);

  const handleConnect = useCallback(() => {
    setConnecting(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in to connect GitHub.");
          setConnecting(false);
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            err.error || "GitHub connection is not available right now.",
          );
          setConnecting(false);
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error("Could not start GitHub connection. Please try again.");
        setConnecting(false);
      } catch (err) {
        console.error("Failed to res:", err);
        toast.error("Something went wrong connecting to GitHub.");
        setConnecting(false);
      }
    })();
  }, []);

  return (
    <div className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <IconBrandGithub size={24} className="text-primary" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Connect GitHub
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Auto-populate your dashboard with repos, languages, and commit
            activity.
          </p>
        </div>
      </div>

      <button
        onClick={handleConnect}
        disabled={connecting}
        className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
      >
        {connecting ? "Connecting..." : "Connect GitHub"}
      </button>

      <p className="text-[10px] text-muted-foreground/60 text-center">
        We only read public repo data. You can disconnect anytime.
      </p>
    </div>
  );
}

export function IntegrationsScreen() {
  const { viewState, builder, refetch } = useIntegrationsData();

  if (viewState === "loading") {
    return (
      <PageShell
        title="Integrations"
        subtitle="Connect tools to auto-build your dashboard."
      >
        <div className="space-y-6">
          <SkeletonBlock className="h-64 p-5" />
          <SkeletonBlock className="h-48 p-5" />
          <SkeletonBlock className="h-48 p-5" />
        </div>
      </PageShell>
    );
  }

  if (
    viewState === "error" ||
    viewState === "not-signed-in" ||
    viewState === "not-builder"
  ) {
    return (
      <PageShell
        title="Integrations"
        subtitle="Connect tools to auto-build your dashboard."
      >
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {viewState === "not-signed-in"
              ? "Please sign in to view integrations."
              : viewState === "not-builder"
                ? "Complete onboarding to access integrations."
                : "Something went wrong. Please try again."}
          </p>
          <Link
            href="/dashboard"
            className="text-sm text-primary hover:text-primary/80 transition-colors mt-2 inline-block"
          >
            Back to Dashboard
          </Link>
        </div>
      </PageShell>
    );
  }

  if (!builder) {
    return null;
  }

  const hasGithub = !!builder.githubUsername && !!builder.githubStats;
  const hasGBP = !!builder.gbpStats;
  const hasLinkedIn = !!builder.linkedinProfile;

  const subtitleParts: string[] = [];
  if (hasGithub) {
    subtitleParts.push(`GitHub @${builder.githubUsername}`);
  }
  if (hasGBP) {
    subtitleParts.push("GBP connected");
  }
  if (hasLinkedIn) {
    subtitleParts.push("LinkedIn enriched");
  }

  return (
    <PageShell
      title="Integrations"
      subtitle={
        subtitleParts.length > 0
          ? subtitleParts.join(" · ")
          : "Connect tools to auto-build your dashboard."
      }
    >
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="space-y-6"
      >
        {/* GitHub: overview or connect CTA */}
        <m.div variants={staggerItem}>
          {hasGithub && builder.githubStats ? (
            <GitHubOverview
              stats={builder.githubStats}
              username={builder.githubUsername!}
            />
          ) : (
            <ConnectGitHubCard />
          )}
        </m.div>

        {/* GBP: overview or connect CTA */}
        <m.div variants={staggerItem}>
          {hasGBP && builder.gbpStats ? (
            <GBPOverview
              stats={builder.gbpStats}
              businessName={builder.gbpStats.businessName}
            />
          ) : (
            <ConnectGBPCard />
          )}
        </m.div>

        {/* LinkedIn: overview or enrich CTA */}
        <m.div variants={staggerItem}>
          {hasLinkedIn && builder.linkedinProfile ? (
            <LinkedInOverview
              profile={builder.linkedinProfile}
              handle={builder.handle}
              siteUrl="https://buffaloprojects.com"
            />
          ) : (
            <LinkedInEnrichCard
              builder={builder}
              onRefresh={() => void refetch()}
            />
          )}
        </m.div>
      </m.div>
    </PageShell>
  );
}
