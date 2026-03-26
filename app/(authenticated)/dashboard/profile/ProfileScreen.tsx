"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback } from "react";
import { toast } from "sonner";

import { DashboardProofCard } from "../components/DashboardProofCard";
import { DashboardViewsCard } from "../components/DashboardViewsCard";
import { PageStrengthIndicator } from "../components/PageStrengthIndicator";
import { PrivacyControl } from "../components/PrivacyControl";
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

  const { score, nextAction } = calculatePageStrength(
    { ...builder, privacy: currentPrivacy },
    projects,
    milestones,
    vouches,
    workEntries,
  );

  return (
    <PageShell
      title="Profile"
      subtitle="Manage your project page, privacy, and sharing."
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
            <PageStrengthIndicator score={score} nextAction={nextAction} />
          </div>
        </m.div>

        {/* Views card */}
        <m.div variants={staggerItem} className="mt-6">
          <DashboardViewsCard handle={builder.handle} />
        </m.div>

        {/* Link to public page */}
        <m.div variants={staggerItem} className="mt-6">
          <Link
            href={`/b/${builder.handle}`}
            className="block rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-all no-underline group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  View your public project page
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  buffaloprojects.com/b/{builder.handle}
                </p>
              </div>
              <span className="text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all text-lg">
                &rarr;
              </span>
            </div>
          </Link>
        </m.div>
      </m.div>
    </PageShell>
  );
}
