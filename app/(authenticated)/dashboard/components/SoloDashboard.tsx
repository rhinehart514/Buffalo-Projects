"use client";

import Link from "next/link";
import { useState, useCallback } from "react";

import { CohortCountdownCard } from "./CohortCountdownCard";
import { DashboardIntegrationsCard } from "./DashboardIntegrationsCard";
import { DashboardProofCard } from "./DashboardProofCard";
import { DashboardViewsCard } from "./DashboardViewsCard";
import { PageStrengthIndicator } from "./PageStrengthIndicator";
import { PrivacyControl } from "./PrivacyControl";

import { PageShell } from "@/components/page-shell";
import { resolvePrivacy } from "@/lib/privacy";
import type {
  Builder,
  Opportunity,
  Organization,
  Project,
  ProjectPrivacy,
  Vouch,
  WeeklyMilestone,
  WorkEntry,
} from "@/types/accelerator";
import { calculatePageStrength } from "@/utils/pageStrength";

interface SoloDashboardProps {
  builder: Builder;
  displayName: string;
  milestones: WeeklyMilestone[];
  opportunities: Opportunity[];
  projects?: Project[];
  vouches?: Vouch[];
  workEntries?: WorkEntry[];
  organizations?: Organization[];
  onBuilderUpdate?: (updates: Partial<Builder>) => void;
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 text-center transition-colors hover:border-foreground/10">
      <p className="text-3xl font-bold text-foreground tabular-nums tracking-tight">
        {value}
      </p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1.5 font-medium">
        {label}
      </p>
    </div>
  );
}

export function SoloDashboard({
  builder,
  displayName,
  milestones,
  projects = [],
  vouches = [],
  workEntries = [],
  organizations = [],
  onBuilderUpdate,
}: SoloDashboardProps) {
  const [currentPrivacy, setCurrentPrivacy] = useState<ProjectPrivacy>(
    resolvePrivacy(builder.privacy, builder.profilePublic),
  );

  const { score, nextAction } = calculatePageStrength(
    { ...builder, privacy: currentPrivacy },
    projects,
    milestones,
    vouches,
    workEntries,
  );

  const handlePrivacyChange = useCallback(
    (privacy: ProjectPrivacy) => {
      setCurrentPrivacy(privacy);
      onBuilderUpdate?.({ privacy, profilePublic: privacy === "public" });
    },
    [onBuilderUpdate],
  );

  const isNew = milestones.length === 0 && projects.length === 0;

  const subtitle = isNew ? (
    "Your project page is empty. Log your first milestone to get started."
  ) : (
    <>
      {milestones.length} milestone{milestones.length !== 1 ? "s" : ""} shipped
      &middot; {projects.length} project{projects.length !== 1 ? "s" : ""}{" "}
      &middot;{" "}
      <Link
        href={`/b/${builder.handle}`}
        className="text-primary hover:text-primary/80 transition-colors no-underline"
      >
        View project page &rarr;
      </Link>
    </>
  );

  return (
    <PageShell title={`Hey, ${displayName}`} subtitle={subtitle}>
      {/* ── Cohort countdown ── */}
      <div className="mb-8">
        <CohortCountdownCard />
      </div>

      {/* ── Quick stats ── */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <StatCard label="Work Entries" value={workEntries.length} />
        <StatCard label="Projects" value={projects.length} />
        <StatCard label="Vouches" value={vouches.length} />
      </div>

      {/* ── Primary CTA ── */}
      <Link
        href="/dashboard/log"
        className="block rounded-xl border border-primary/20 bg-primary/[0.04] p-5 hover:bg-primary/[0.08] transition-all no-underline group"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">
              View Activity
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {workEntries.length === 0
                ? "Connect GitHub or add your first work entry."
                : `${workEntries.length} entr${workEntries.length !== 1 ? "ies" : "y"} logged`}
            </p>
          </div>
          <span className="text-primary group-hover:translate-x-0.5 transition-transform text-lg">
            &rarr;
          </span>
        </div>
      </Link>

      {/* ── Integrations Hub ── */}
      <div className="mt-6">
        <DashboardIntegrationsCard builder={builder} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-8">
        {/* Project page card + privacy */}
        <div className="space-y-3">
          <DashboardProofCard builder={builder} />
          <PrivacyControl
            currentPrivacy={currentPrivacy}
            handle={builder.handle}
            onPrivacyChange={handlePrivacyChange}
          />
        </div>

        {/* Page strength + views */}
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-card p-4">
            <PageStrengthIndicator score={score} nextAction={nextAction} />
          </div>
          <DashboardViewsCard handle={builder.handle} />
        </div>
      </div>

      {/* ── Org links (if any) ── */}
      {organizations.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-8">
          {organizations.map((org) => (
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
    </PageShell>
  );
}
