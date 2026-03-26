"use client";

import {
  IconTool,
  IconUsersGroup,
  IconBook,
  IconCalendar,
  IconTarget,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";

import { useDashboardData } from "../hooks/useDashboardData";

import { CohortGate } from "@/components/cohort/CohortGate";
import { PageShell } from "@/components/page-shell";
import { COHORT } from "@/constants/cohort";
import {
  dashboardStagger,
  staggerContainer,
  staggerItem,
  liftHover,
} from "@/lib/animations";

function getCurrentWeek(): number {
  const now = new Date();
  const start = COHORT.startDate;
  const diffMs = now.getTime() - start.getTime();
  if (diffMs < 0) {
    return 0;
  }
  const week = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 7)) + 1;
  return Math.min(week, 5);
}

export default function CohortHomePage() {
  const { builder, milestones, pod, podMembers, podNewComments, viewState } =
    useDashboardData();

  const currentWeek = getCurrentWeek();
  const submittedMilestones = milestones.length;

  // Loading state
  if (viewState === "loading" || !builder) {
    return (
      <CohortGate>
        <PageShell title="Cohort Home" subtitle="Loading...">
          <div className="space-y-4">
            <div className="h-20 animate-pulse rounded-xl bg-input" />
            <div className="grid grid-cols-3 gap-4">
              <div className="h-24 animate-pulse rounded-xl bg-input" />
              <div className="h-24 animate-pulse rounded-xl bg-input" />
              <div className="h-24 animate-pulse rounded-xl bg-input" />
            </div>
          </div>
        </PageShell>
      </CohortGate>
    );
  }

  return (
    <CohortGate>
      <PageShell
        title="Cohort Home"
        subtitle={`${COHORT.label} · Your cohort at a glance.`}
      >
        <m.div variants={dashboardStagger} initial="initial" animate="animate">
          {/* ── Welcome banner ── */}
          <m.div
            variants={staggerItem}
            className="rounded-xl border border-primary/20 bg-primary/[0.03] p-5 mb-8"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Cohort 1 —{" "}
                  {currentWeek > 0 ? `Week ${currentWeek}` : "Starting soon"}
                </p>
                {pod && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pod: {pod.name} · {podMembers.length} member
                    {podMembers.length !== 1 ? "s" : ""}
                  </p>
                )}
              </div>

              {/* Week progress */}
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((week) => (
                  <div
                    key={week}
                    className={`h-2 w-6 rounded-full ${
                      week < currentWeek
                        ? "bg-emerald-500"
                        : week === currentWeek
                          ? "bg-primary"
                          : "bg-muted-foreground/15"
                    }`}
                    title={`Week ${week}`}
                  />
                ))}
              </div>
            </div>
          </m.div>

          {/* ── Quick stats ── */}
          <m.div variants={staggerItem} className="grid grid-cols-3 gap-4 mb-8">
            <div className="rounded-xl border border-border bg-card p-4 text-center">
              <p className="text-2xl font-bold text-foreground tabular-nums">
                {submittedMilestones}
                <span className="text-sm text-muted-foreground font-normal">
                  /5
                </span>
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">
                Milestones
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 text-center">
              <p className="text-2xl font-bold text-foreground tabular-nums">
                {podMembers.length}
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">
                Pod Members
              </p>
              {podNewComments > 0 && (
                <span className="inline-block mt-1 rounded-full bg-primary/10 text-primary text-[10px] px-2 py-0.5">
                  {podNewComments} new comment{podNewComments !== 1 ? "s" : ""}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-border bg-card p-4 text-center">
              <p className="text-2xl font-bold text-foreground tabular-nums">
                12
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">
                Resources
              </p>
            </div>
          </m.div>

          {/* ── Navigation grid ── */}
          <m.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8"
          >
            <m.div variants={staggerItem}>
              <Link
                href="/dashboard/cohort/tools"
                className="block rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-all no-underline group"
              >
                <m.div {...liftHover}>
                  <div className="flex items-center justify-between mb-2">
                    <IconTool size={20} stroke={1.5} className="text-primary" />
                    <span className="text-muted-foreground group-hover:translate-x-0.5 transition-transform text-sm">
                      &rarr;
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">Tools</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {builder.workspaceCode
                      ? "1 workspace"
                      : "Workspaces & documents"}
                  </p>
                </m.div>
              </Link>
            </m.div>

            <m.div variants={staggerItem}>
              <Link
                href="/dashboard/cohort/pod"
                className="block rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-all no-underline group"
              >
                <m.div {...liftHover}>
                  <div className="flex items-center justify-between mb-2">
                    <IconUsersGroup
                      size={20}
                      stroke={1.5}
                      className="text-primary"
                    />
                    {podNewComments > 0 && (
                      <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold text-primary-foreground">
                        {podNewComments}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    My Pod
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {podMembers.length} member
                    {podMembers.length !== 1 ? "s" : ""}
                    {podNewComments > 0 ? `, ${podNewComments} new` : ""}
                  </p>
                </m.div>
              </Link>
            </m.div>

            <m.div variants={staggerItem}>
              <Link
                href="/dashboard/cohort/resources"
                className="block rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-all no-underline group"
              >
                <m.div {...liftHover}>
                  <div className="flex items-center justify-between mb-2">
                    <IconBook size={20} stroke={1.5} className="text-primary" />
                    <span className="text-muted-foreground group-hover:translate-x-0.5 transition-transform text-sm">
                      &rarr;
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    Resources
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    12 articles & guides
                  </p>
                </m.div>
              </Link>
            </m.div>
          </m.div>

          {/* ── Upcoming ── */}
          <m.div variants={staggerItem}>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 mb-3">
                <IconCalendar size={16} className="text-muted-foreground" />
                <h3 className="text-sm font-semibold text-foreground">
                  Upcoming
                </h3>
              </div>
              <div className="space-y-2">
                {currentWeek > 0 && currentWeek <= 5 && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <IconTarget size={14} className="text-primary" />
                      <p className="text-xs text-foreground">
                        Week {currentWeek} milestone due
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {submittedMilestones >= currentWeek
                        ? "Submitted"
                        : "Due this week"}
                    </span>
                  </div>
                )}
                {currentWeek === 5 && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <IconCalendar size={14} className="text-primary" />
                      <p className="text-xs text-foreground">Demo Day</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      Week 5
                    </span>
                  </div>
                )}
                {currentWeek === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Cohort starts soon. Get your profile and projects set up!
                  </p>
                )}
              </div>
            </div>
          </m.div>
        </m.div>
      </PageShell>
    </CohortGate>
  );
}
