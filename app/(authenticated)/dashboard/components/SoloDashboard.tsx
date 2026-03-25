"use client";

import Link from "next/link";
import { useState, useCallback } from "react";

import { DashboardExportCard } from "./DashboardExportCard";
import { DashboardIntegrationsCard } from "./DashboardIntegrationsCard";
import { DashboardLogWork } from "./DashboardLogWork";
import { DashboardMetricCard } from "./DashboardMetricCard";
import { DashboardOpportunitiesCard } from "./DashboardOpportunitiesCard";
import { DashboardProofCard } from "./DashboardProofCard";
import { DashboardViewsCard } from "./DashboardViewsCard";
import { DashboardVouchCard } from "./DashboardVouchCard";
import { InlineSettings } from "./InlineSettings";
import { PageStrengthIndicator } from "./PageStrengthIndicator";
import { PrivacyControl } from "./PrivacyControl";

import { resolvePrivacy } from "@/lib/privacy";
import type {
  Builder,
  Opportunity,
  Organization,
  Project,
  ProjectPrivacy,
  Vouch,
  Week,
  WeeklyMilestone,
} from "@/types/accelerator";
import { calculatePageStrength } from "@/utils/pageStrength";

interface SoloDashboardProps {
  builder: Builder;
  displayName: string;
  milestones: WeeklyMilestone[];
  opportunities: Opportunity[];
  projects?: Project[];
  vouches?: Vouch[];
  organizations?: Organization[];
  onSubmitMilestone: (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => Promise<void>;
  onUpdateMilestone?: (
    week: Week,
    data: {
      shipped: string;
      learned: string;
      next: string;
      evidenceLinks: string[];
    },
  ) => Promise<void>;
  onBuilderUpdate?: (updates: Partial<Builder>) => void;
}

export function SoloDashboard({
  builder,
  displayName,
  milestones,
  opportunities,
  projects = [],
  vouches = [],
  organizations = [],
  onSubmitMilestone,
  onUpdateMilestone,
  onBuilderUpdate,
}: SoloDashboardProps) {
  const [currentPrivacy, setCurrentPrivacy] = useState<ProjectPrivacy>(
    resolvePrivacy(builder.privacy, builder.profilePublic),
  );

  const { score, nextAction } = calculatePageStrength(
    { ...builder, privacy: currentPrivacy },
    projects,
    milestones,
  );

  const handlePrivacyChange = useCallback(
    (privacy: ProjectPrivacy) => {
      setCurrentPrivacy(privacy);
      onBuilderUpdate?.({ privacy, profilePublic: privacy === "public" });
    },
    [onBuilderUpdate],
  );

  const handleSettingsUpdate = useCallback(
    (updates: Partial<Builder>) => {
      onBuilderUpdate?.(updates);
    },
    [onBuilderUpdate],
  );

  return (
    <div className="flex flex-col text-foreground selection:bg-primary/20">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-6 py-10 md:px-8 md:py-14">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              {milestones.length === 0
                ? "Get started \u2014 submit your first milestone"
                : `Hey, ${displayName}`}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {milestones.length === 0 && projects.length === 0 ? (
                "Submit your first milestone to start building your proof page."
              ) : (
                <>
                  {milestones.length} milestone
                  {milestones.length !== 1 ? "s" : ""} shipped &middot;{" "}
                  {projects.length} project
                  {projects.length !== 1 ? "s" : ""} &middot;{" "}
                  <Link
                    href={`/b/${builder.handle}`}
                    className="text-primary hover:text-primary/80 transition-colors no-underline"
                  >
                    View proof page &rarr;
                  </Link>
                </>
              )}
            </p>
          </div>

          {/* Layout: focused onboarding for new users, full grid for returning */}
          {milestones.length === 0 && projects.length === 0 ? (
            <div className="max-w-2xl space-y-6">
              <DashboardLogWork
                builder={builder}
                milestones={milestones}
                onSubmitMilestone={onSubmitMilestone}
                onUpdateMilestone={onUpdateMilestone}
              />
              <div className="rounded-xl border border-border bg-card p-4">
                <PageStrengthIndicator score={score} nextAction={nextAction} />
              </div>
              <div className="space-y-3">
                <DashboardProofCard builder={builder} />
                <PrivacyControl
                  currentPrivacy={currentPrivacy}
                  handle={builder.handle}
                  onPrivacyChange={handlePrivacyChange}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* ── Row 1: Proof Page (wide) ── */}
              <div className="lg:col-span-2 space-y-3">
                <DashboardProofCard builder={builder} />
                <div className="flex items-center gap-4 flex-wrap">
                  <PrivacyControl
                    currentPrivacy={currentPrivacy}
                    handle={builder.handle}
                    onPrivacyChange={handlePrivacyChange}
                  />
                </div>
              </div>

              {/* Page Strength */}
              <div className="rounded-xl border border-border bg-card p-4">
                <PageStrengthIndicator score={score} nextAction={nextAction} />
              </div>

              {/* ── Row 2: Log Work + Views ── */}
              <div className="lg:col-span-2">
                <DashboardLogWork
                  builder={builder}
                  milestones={milestones}
                  onSubmitMilestone={onSubmitMilestone}
                  onUpdateMilestone={onUpdateMilestone}
                />
              </div>

              <DashboardViewsCard handle={builder.handle} />

              {/* ── Row 3: Projects + Quick Settings ── */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-foreground">
                    Projects
                  </p>
                  <span className="text-[10px] text-muted-foreground">
                    {projects.length} project
                    {projects.length !== 1 ? "s" : ""}
                  </span>
                </div>
                {projects.length > 0 ? (
                  <div className="space-y-2">
                    {projects.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-lg border border-border bg-input px-3 py-2"
                      >
                        <p className="text-sm font-medium text-foreground truncate">
                          {p.title}
                        </p>
                        {p.description && (
                          <p className="text-xs text-muted-foreground truncate">
                            {p.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground">
                      No projects yet. Add one to get started.
                    </p>
                    <Link
                      href="/dashboard/settings"
                      className="inline-block mt-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-primary hover:text-primary/80 hover:border-border-hover transition-all no-underline"
                    >
                      Add a project &rarr;
                    </Link>
                  </>
                )}
              </div>

              <InlineSettings
                builder={builder}
                onUpdate={handleSettingsUpdate}
              />

              {/* ── Row 4: Integrations + Metric ── */}
              <DashboardIntegrationsCard builder={builder} />
              <DashboardMetricCard builder={builder} />

              {/* ── Row 5: Opportunities + Vouches + Export ── */}
              <DashboardOpportunitiesCard
                builder={builder}
                opportunities={opportunities}
              />
              <DashboardVouchCard
                handle={builder.handle}
                vouchCount={vouches.length}
              />
              <DashboardExportCard handle={builder.handle} />

              {/* Org dashboard link — shown only if user belongs to an org */}
              {organizations.length > 0 &&
                organizations.map((org) => (
                  <Link
                    key={org.id}
                    href={`/org/${org.slug}`}
                    className="rounded-xl border border-border bg-card p-5 space-y-2 hover:border-primary/30 hover:bg-primary/[0.04] transition-all no-underline block"
                  >
                    <p className="text-sm font-semibold text-foreground">
                      {org.name}
                    </p>
                    {org.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {org.description}
                      </p>
                    )}
                    <p className="text-[10px] text-primary">
                      View org dashboard &rarr;
                    </p>
                  </Link>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
