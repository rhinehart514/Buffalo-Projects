"use client";

import { IconWorldWww } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";

import { DashboardIntegrationsCard } from "../components/DashboardIntegrationsCard";

import { GitHubOverview } from "./components/GitHubOverview";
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

function formatDate(date: Date | string | undefined): string {
  if (!date) {
    return "Never";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) {
    return "Unknown";
  }
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function StatusDot({ status }: { status: "live" | "down" | "unknown" }) {
  const colors = {
    live: "bg-emerald-500",
    down: "bg-red-500",
    unknown: "bg-muted-foreground/40",
  };
  const labels = {
    live: "Live",
    down: "Down",
    unknown: "Unknown",
  };
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-2 w-2 rounded-full ${colors[status]}`} />
      <span className="text-xs text-foreground">{labels[status]}</span>
    </span>
  );
}

export function IntegrationsScreen() {
  const { viewState, builder } = useIntegrationsData();

  if (viewState === "loading") {
    return (
      <PageShell
        title="Integrations"
        subtitle="Connect GitHub, badges, and monitoring."
      >
        <div className="space-y-6">
          <SkeletonBlock className="h-64 p-5" />
          <SkeletonBlock className="h-32 p-5" />
          <SkeletonBlock className="h-32 p-5" />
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
        subtitle="Connect GitHub, badges, and monitoring."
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

  const urlStatus = builder.projectUrlStatus ?? "unknown";
  const urlLastChecked = builder.projectUrlLastChecked;

  return (
    <PageShell
      title="Integrations"
      subtitle={`${builder.githubUsername ? "GitHub connected" : "Connect services"} · monitoring and automation.`}
    >
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="space-y-6"
      >
        {/* ── GitHub Overview (when connected) ── */}
        {builder.githubUsername && builder.githubStats && (
          <m.div variants={staggerItem}>
            <GitHubOverview
              stats={builder.githubStats}
              username={builder.githubUsername}
            />
          </m.div>
        )}

        {/* ── Connected Services ── */}
        <m.div variants={staggerItem}>
          <DashboardIntegrationsCard builder={builder} />
        </m.div>

        {/* ── URL Monitoring ── */}
        <m.div variants={staggerItem}>
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <IconWorldWww size={16} className="text-muted-foreground" />
              <h3 className="text-sm font-semibold text-foreground">
                URL Monitoring
              </h3>
            </div>

            {builder.projectUrl ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground truncate max-w-[70%]">
                    {builder.projectUrl}
                  </p>
                  <StatusDot status={urlStatus} />
                </div>
                <p className="text-[10px] text-muted-foreground/60">
                  Last checked: {formatDate(urlLastChecked)}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Add a project URL in your{" "}
                <Link
                  href="/dashboard/settings"
                  className="text-primary hover:text-primary/80 transition-colors"
                >
                  settings
                </Link>{" "}
                to enable monitoring.
              </p>
            )}
          </div>
        </m.div>

        {/* ── Weekly Digest (Coming Soon — with blurred preview) ── */}
        <m.div variants={staggerItem}>
          <div className="rounded-xl border border-border bg-card p-5 space-y-3 relative overflow-hidden">
            <h3 className="text-sm font-semibold text-foreground">
              Weekly Digest
            </h3>
            {/* Blurred mockup */}
            <div className="relative">
              <div className="blur-[3px] select-none pointer-events-none space-y-2 opacity-50">
                <div className="rounded-lg bg-secondary/50 p-3 space-y-1.5">
                  <p className="text-xs text-foreground font-medium">
                    Your Week in Review
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    12 commits · 3 projects · 2 new views
                  </p>
                  <div className="flex gap-2 mt-2">
                    <div className="h-6 w-16 rounded bg-primary/10" />
                    <div className="h-6 w-20 rounded bg-secondary" />
                  </div>
                </div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-card border border-border px-3 py-1.5 text-[10px] font-medium text-muted-foreground shadow-sm">
                  Coming week 2
                </span>
              </div>
            </div>
          </div>
        </m.div>
      </m.div>
    </PageShell>
  );
}
