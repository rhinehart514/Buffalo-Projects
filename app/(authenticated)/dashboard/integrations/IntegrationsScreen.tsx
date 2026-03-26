"use client";

import { IconCopy, IconCheck, IconWorldWww } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback } from "react";

import { DashboardIntegrationsCard } from "../components/DashboardIntegrationsCard";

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
  const [copied, setCopied] = useState(false);

  const badgeMarkdown = builder?.handle
    ? `[![Buffalo Projects](https://buffaloprojects.com/api/badge/${builder.handle})](https://buffaloprojects.com/b/${builder.handle})`
    : "";

  const handleCopyBadge = useCallback(() => {
    if (!badgeMarkdown) {
      return;
    }
    void navigator.clipboard.writeText(badgeMarkdown).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [badgeMarkdown]);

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
      subtitle="Connect GitHub, badges, and monitoring."
      action={
        <Link
          href="/dashboard"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors no-underline"
        >
          &larr; Dashboard
        </Link>
      }
    >
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="space-y-6"
      >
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

        {/* ── Badge Embed ── */}
        <m.div variants={staggerItem}>
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              GitHub README Badge
            </h3>
            <p className="text-xs text-muted-foreground">
              Add a badge to your GitHub README that links to your project page.
            </p>

            {builder.handle ? (
              <div className="relative">
                <pre className="text-[11px] text-muted-foreground bg-secondary/50 rounded-lg p-3 pr-10 overflow-x-auto">
                  {badgeMarkdown}
                </pre>
                <button
                  onClick={handleCopyBadge}
                  className="absolute top-2 right-2 p-1.5 rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                  aria-label="Copy badge code"
                >
                  {copied ? (
                    <IconCheck size={14} className="text-emerald-500" />
                  ) : (
                    <IconCopy size={14} />
                  )}
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground/60">
                Set up your handle to get a badge.
              </p>
            )}
          </div>
        </m.div>

        {/* ── Weekly Digest (Coming Soon) ── */}
        <m.div variants={staggerItem}>
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold text-foreground">
              Weekly Digest
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Get a weekly email summary of your activity, page views, and new
              vouches.
            </p>
            <p className="text-[10px] text-muted-foreground/60 mt-3 border-t border-border/50 pt-3">
              Coming soon
            </p>
          </div>
        </m.div>
      </m.div>
    </PageShell>
  );
}
