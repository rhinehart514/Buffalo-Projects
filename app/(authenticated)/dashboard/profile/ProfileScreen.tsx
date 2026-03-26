"use client";

import { IconCopy, IconCheck } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback } from "react";
import { toast } from "sonner";

import { DashboardProofCard } from "../components/DashboardProofCard";
import { DashboardViewsCard } from "../components/DashboardViewsCard";
import { PageStrengthBreakdown } from "../components/PageStrengthBreakdown";
import { PageStrengthIndicator } from "../components/PageStrengthIndicator";
import { PrivacyControl } from "../components/PrivacyControl";
import { SectionCustomizer } from "../components/SectionCustomizer";
import { ShareCard } from "../components/ShareCard";

import { useProfileData } from "./hooks/useProfileData";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";
import { resolvePrivacy } from "@/lib/privacy";
import type { ProjectPrivacy } from "@/types/accelerator";
import { calculatePageStrength } from "@/utils/pageStrength";

export function ProfileScreen() {
  const {
    builder,
    projects,
    milestones,
    vouches,
    workEntries,
    loading,
    error,
  } = useProfileData();

  const [currentPrivacy, setCurrentPrivacy] =
    useState<ProjectPrivacy>("private");
  const [privacyInitialized, setPrivacyInitialized] = useState(false);

  // Sync privacy state once builder loads
  if (builder && !privacyInitialized) {
    setCurrentPrivacy(resolvePrivacy(builder.privacy, builder.profilePublic));
    setPrivacyInitialized(true);
  }

  const handleSectionOrderSave = useCallback((order: string[]) => {
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }

        const idToken = await currentUser.getIdToken();
        const res = await fetch("/api/builder", {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ sectionOrder: order }),
        });

        if (!res.ok) {
          toast.error("Failed to save layout");
        }
      } catch {
        toast.error("Failed to save layout");
      }
    })();
  }, []);

  const handlePrivacyChange = useCallback((privacy: ProjectPrivacy) => {
    setCurrentPrivacy(privacy);

    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }

        const idToken = await currentUser.getIdToken();
        const res = await fetch("/api/builder", {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            privacy,
            profilePublic: privacy === "public",
          }),
        });

        if (!res.ok) {
          toast.error("Failed to update privacy setting");
        }
      } catch {
        toast.error("Failed to update privacy setting");
      }
    })();
  }, []);

  // Loading skeleton
  if (loading) {
    return (
      <PageShell
        title="Profile"
        subtitle="Manage your project page, privacy, and sharing."
      >
        <div className="space-y-6">
          <div className="h-48 animate-pulse rounded-xl bg-input" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="h-24 animate-pulse rounded-xl bg-input" />
            <div className="h-24 animate-pulse rounded-xl bg-input" />
          </div>
          <div className="h-40 animate-pulse rounded-xl bg-input" />
        </div>
      </PageShell>
    );
  }

  // Error state
  if (error || !builder) {
    return (
      <PageShell
        title="Profile"
        subtitle="Manage your project page, privacy, and sharing."
      >
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {error ?? "Could not load your profile."}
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

  const strengthResult = calculatePageStrength(
    { ...builder, privacy: currentPrivacy },
    projects,
    milestones,
    vouches,
    workEntries,
  );

  const badgeMarkdown = builder.handle
    ? `[![Buffalo Projects](https://buffaloprojects.com/api/badge/${builder.handle})](https://buffaloprojects.com/b/${builder.handle})`
    : "";

  return (
    <PageShell
      title="Your Project Page"
      subtitle={
        builder.handle ? (
          <span className="font-mono text-xs">
            buffaloprojects.com/b/{builder.handle}
          </span>
        ) : (
          <span>
            Set up your project page handle to get started.{" "}
            <Link
              href="/dashboard/settings"
              className="text-primary hover:text-primary/80 transition-colors no-underline"
            >
              Set up your handle &rarr;
            </Link>
          </span>
        )
      }
      action={
        builder.handle ? (
          <a
            href={`/b/${builder.handle}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary hover:text-primary/80 transition-colors no-underline"
          >
            Preview &rarr;
          </a>
        ) : undefined
      }
    >
      <m.div variants={dashboardStagger} initial="initial" animate="animate">
        {/* Project page card */}
        <m.div variants={staggerItem}>
          <DashboardProofCard builder={builder} />
        </m.div>

        {/* Privacy + Page Strength row */}
        <m.div
          variants={staggerItem}
          className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6"
        >
          <div className="space-y-3">
            <PrivacyControl
              currentPrivacy={currentPrivacy}
              handle={builder.handle}
              onPrivacyChange={handlePrivacyChange}
            />
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <PageStrengthIndicator
              score={strengthResult.score}
              nextAction={strengthResult.nextAction}
            />
          </div>
        </m.div>

        {/* Section Customizer */}
        <m.div variants={staggerItem} className="mt-6">
          <SectionCustomizer
            initialOrder={builder.sectionOrder}
            onSave={handleSectionOrderSave}
          />
        </m.div>

        {/* Page Strength Breakdown */}
        <m.div variants={staggerItem} className="mt-6">
          <PageStrengthBreakdown result={strengthResult} />
        </m.div>

        {/* Views card */}
        <m.div variants={staggerItem} className="mt-6">
          <DashboardViewsCard handle={builder.handle} />
        </m.div>

        {/* Share Card */}
        <m.div variants={staggerItem} className="mt-6">
          <ShareCard
            handle={builder.handle}
            views={builder.profileViews ?? 0}
          />
        </m.div>

        {/* Badge Embed */}
        {builder.handle && (
          <m.div variants={staggerItem} className="mt-6">
            <BadgeEmbed markdown={badgeMarkdown} />
          </m.div>
        )}
      </m.div>
    </PageShell>
  );
}

function BadgeEmbed({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(markdown).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [markdown]);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <h3 className="text-sm font-semibold text-foreground">
        GitHub README Badge
      </h3>
      <p className="text-xs text-muted-foreground">
        Add a badge to your GitHub README that links to your project page.
      </p>
      <div className="relative">
        <pre className="text-[11px] text-muted-foreground bg-secondary/50 rounded-lg p-3 pr-10 overflow-x-auto">
          {markdown}
        </pre>
        <button
          onClick={handleCopy}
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
    </div>
  );
}
