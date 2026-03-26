"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useMemo } from "react";

import { BuilderPulse } from "./BuilderPulse";
import { CohortCountdownCard } from "./CohortCountdownCard";
import { QuickActionGrid } from "./QuickActionGrid";
import { RecentActivityStrip } from "./RecentActivityStrip";

import { PageShell } from "@/components/page-shell";
import { useCountUp } from "@/hooks/useCountUp";
import {
  dashboardStagger,
  staggerItem,
  staggerContainer,
  liftHover,
} from "@/lib/animations";
import type {
  Builder,
  Opportunity,
  Organization,
  Project,
  Vouch,
  WeeklyMilestone,
  WorkEntry,
} from "@/types/accelerator";

interface SoloDashboardProps {
  builder: Builder;
  displayName: string;
  milestones: WeeklyMilestone[];
  opportunities: Opportunity[];
  projects?: Project[];
  vouches?: Vouch[];
  workEntries?: WorkEntry[];
  organizations?: Organization[];
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail?: string;
}) {
  const animatedValue = useCountUp(value);
  return (
    <m.div
      variants={staggerItem}
      {...liftHover}
      className="rounded-xl border border-border bg-card p-5 text-center transition-colors hover:border-foreground/10"
    >
      <p className="text-3xl font-bold text-foreground tabular-nums tracking-tight">
        {animatedValue}
      </p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1.5 font-medium">
        {label}
      </p>
      {detail && (
        <p className="text-[10px] text-muted-foreground/60 mt-1">{detail}</p>
      )}
    </m.div>
  );
}

function OnboardingChecklist({
  hasGithub,
  hasProject,
  hasWorkEntry,
}: {
  hasGithub: boolean;
  hasProject: boolean;
  hasWorkEntry: boolean;
}) {
  const steps = [
    {
      done: hasGithub,
      label: "Connect GitHub",
      href: "/dashboard/integrations",
    },
    { done: hasProject, label: "Add a project", href: "/dashboard/projects" },
    {
      done: hasWorkEntry,
      label: "Log your first entry",
      href: "/dashboard/log",
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  return (
    <m.div
      variants={staggerItem}
      className="rounded-xl border border-primary/20 bg-primary/[0.03] p-6"
    >
      <p className="text-sm font-semibold text-foreground mb-1">Get started</p>
      <p className="text-xs text-muted-foreground mb-4">
        {completedCount}/3 complete — finish these to build your project page.
      </p>
      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="space-y-3"
      >
        {steps.map((step) => (
          <m.div key={step.label} variants={staggerItem}>
            <Link
              href={step.href}
              className="flex items-center gap-3 no-underline group"
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold ${
                  step.done
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-500"
                    : "border-border text-muted-foreground/40"
                }`}
              >
                {step.done ? "\u2713" : ""}
              </span>
              <span
                className={`text-sm ${
                  step.done
                    ? "text-muted-foreground line-through"
                    : "text-foreground group-hover:text-primary"
                } transition-colors`}
              >
                {step.label}
              </span>
              {!step.done && (
                <span className="text-primary text-xs ml-auto group-hover:translate-x-0.5 transition-transform">
                  &rarr;
                </span>
              )}
            </Link>
          </m.div>
        ))}
      </m.div>
    </m.div>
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
}: SoloDashboardProps) {
  const isNew =
    milestones.length === 0 &&
    projects.length === 0 &&
    workEntries.length === 0;

  const workEntryDetail = useMemo(() => {
    const now = new Date();
    const last7 = new Date(now);
    last7.setDate(last7.getDate() - 7);
    const prior7 = new Date(now);
    prior7.setDate(prior7.getDate() - 14);

    const last7Key = last7.toISOString().slice(0, 10);
    const prior7Key = prior7.toISOString().slice(0, 10);
    const nowKey = now.toISOString().slice(0, 10);

    const recentCount = workEntries.filter(
      (e) => e.dateKey >= last7Key && e.dateKey <= nowKey,
    ).length;
    const priorCount = workEntries.filter(
      (e) => e.dateKey >= prior7Key && e.dateKey < last7Key,
    ).length;

    if (recentCount > priorCount) {
      return `\u2191 ${recentCount} this week`;
    }
    if (recentCount < priorCount) {
      return `\u2193 ${recentCount} this week`;
    }
    return `${recentCount} this week`;
  }, [workEntries]);

  const projectDetail = useMemo(() => {
    const pubCount = projects.filter((p) => p.privacy === "public").length;
    const privCount = projects.length - pubCount;
    if (projects.length === 0) {
      return undefined;
    }
    return `${pubCount} public \u00b7 ${privCount} private`;
  }, [projects]);

  const vouchDetail = useMemo(() => {
    if (vouches.length === 0) {
      return undefined;
    }
    const latest = vouches[vouches.length - 1];
    return latest?.authorName ? `Latest: ${latest.authorName}` : undefined;
  }, [vouches]);

  const subtitle = isNew ? (
    "Your project page is empty. Complete the steps below to get started."
  ) : (
    <>
      {workEntries.length} entr{workEntries.length !== 1 ? "ies" : "y"} logged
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
      <m.div variants={dashboardStagger} initial="initial" animate="animate">
        <m.div variants={staggerItem} className="mb-8">
          <CohortCountdownCard />
        </m.div>

        {isNew ? (
          <OnboardingChecklist
            hasGithub={!!builder.githubUsername}
            hasProject={projects.length > 0}
            hasWorkEntry={workEntries.length > 0}
          />
        ) : (
          <>
            <m.div variants={staggerItem}>
              <BuilderPulse workEntries={workEntries} />
            </m.div>

            <m.div
              variants={staggerItem}
              className="grid grid-cols-3 gap-4 mb-8"
            >
              <StatCard
                label="Work Entries"
                value={workEntries.length}
                detail={workEntryDetail}
              />
              <StatCard
                label="Projects"
                value={projects.length}
                detail={projectDetail}
              />
              <StatCard
                label="Vouches"
                value={vouches.length}
                detail={vouchDetail}
              />
            </m.div>

            <m.div variants={staggerItem}>
              <QuickActionGrid
                workEntryCount={workEntries.length}
                projectCount={projects.length}
                handle={builder.handle}
                githubConnected={!!builder.githubUsername}
              />
            </m.div>

            <m.div variants={staggerItem}>
              <RecentActivityStrip workEntries={workEntries} />
            </m.div>
          </>
        )}

        {organizations.length > 0 && (
          <m.div
            variants={staggerItem}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-8"
          >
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
          </m.div>
        )}
      </m.div>
    </PageShell>
  );
}
