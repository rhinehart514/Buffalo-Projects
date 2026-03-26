"use client";

import { m } from "framer-motion";
import Link from "next/link";

import { CohortCountdownCard } from "./CohortCountdownCard";

import { PageShell } from "@/components/page-shell";
import { useCountUp } from "@/hooks/useCountUp";
import {
  dashboardStagger,
  staggerItem,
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

function StatCard({ label, value }: { label: string; value: number }) {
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
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
      >
        {/* ── Cohort countdown ── */}
        <m.div variants={staggerItem} className="mb-8">
          <CohortCountdownCard />
        </m.div>

        {/* ── Quick stats ── */}
        <m.div variants={staggerItem} className="grid grid-cols-3 gap-4 mb-8">
          <StatCard label="Work Entries" value={workEntries.length} />
          <StatCard label="Projects" value={projects.length} />
          <StatCard label="Vouches" value={vouches.length} />
        </m.div>

        {/* ── Primary CTA ── */}
        <m.div variants={staggerItem}>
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
        </m.div>

        {/* ── Profile summary ── */}
        <m.div variants={staggerItem} className="mt-6">
          <Link
            href="/dashboard/profile"
            className="block rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-all no-underline group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">Profile</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {builder.handle ? `buffaloprojects.com/b/${builder.handle}` : "Set up your project page"}
                </p>
              </div>
              <span className="text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all text-lg">
                &rarr;
              </span>
            </div>
          </Link>
        </m.div>

        {/* ── Integrations summary ── */}
        <m.div variants={staggerItem} className="mt-6">
          <Link
            href="/dashboard/integrations"
            className="block rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-all no-underline group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">Integrations</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {builder.githubUsername ? `GitHub: ${builder.githubUsername}` : "Connect GitHub to auto-log work"}
                </p>
              </div>
              <span className="text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all text-lg">
                &rarr;
              </span>
            </div>
          </Link>
        </m.div>

        {/* ── Org links (if any) ── */}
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
