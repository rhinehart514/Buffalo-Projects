"use client";

import {
  IconCode,
  IconDownload,
  IconBrain,
  IconLayoutBoard,
  IconFileText,
  IconLock,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";

import { useDashboardData } from "../../hooks/useDashboardData";

import { CohortGate } from "@/components/cohort/CohortGate";
import { PageShell } from "@/components/page-shell";
import {
  dashboardStagger,
  staggerContainer,
  staggerItem,
  liftHover,
} from "@/lib/animations";

export default function CohortToolsPage() {
  const { builder, viewState } = useDashboardData();

  if (viewState === "loading" || !builder) {
    return (
      <CohortGate>
        <PageShell title="Tools" subtitle="Loading...">
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-xl bg-input" />
            <div className="grid grid-cols-2 gap-4">
              <div className="h-24 animate-pulse rounded-xl bg-input" />
              <div className="h-24 animate-pulse rounded-xl bg-input" />
            </div>
          </div>
        </PageShell>
      </CohortGate>
    );
  }

  const hasWorkspace = !!builder.workspaceCode;

  return (
    <CohortGate>
      <PageShell title="Tools" subtitle="Workspaces, documents, and export.">
        <m.div variants={dashboardStagger} initial="initial" animate="animate">
          {/* ── Workspace access ── */}
          {hasWorkspace && (
            <m.div variants={staggerItem} className="mb-6">
              <Link
                href={`/edit/${builder.workspaceCode}`}
                className="block rounded-xl border border-primary/20 bg-primary/[0.04] p-5 hover:bg-primary/[0.08] transition-all no-underline group"
              >
                <m.div {...liftHover}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <IconCode
                        size={20}
                        stroke={1.5}
                        className="text-primary"
                      />
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Your Workspace
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Continue working on your project
                        </p>
                      </div>
                    </div>
                    <span className="text-primary group-hover:translate-x-0.5 transition-transform text-lg">
                      &rarr;
                    </span>
                  </div>
                </m.div>
              </Link>
            </m.div>
          )}

          {/* ── Quick tools grid ── */}
          <m.div variants={staggerItem} className="mb-6">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
              Quick Tools
            </p>
            <m.div
              variants={staggerContainer}
              initial="initial"
              animate="animate"
              className="grid grid-cols-2 gap-3"
            >
              <m.div variants={staggerItem}>
                <Link
                  href="/dashboard/projects"
                  className="block rounded-xl border border-border bg-card p-4 hover:border-foreground/10 transition-all no-underline"
                >
                  <m.div {...liftHover}>
                    <IconDownload
                      size={18}
                      stroke={1.5}
                      className="text-muted-foreground mb-2"
                    />
                    <p className="text-sm font-medium text-foreground">
                      Import Project
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      From GitHub repos
                    </p>
                  </m.div>
                </Link>
              </m.div>

              <m.div variants={staggerItem}>
                {hasWorkspace ? (
                  <Link
                    href={`/edit/${builder.workspaceCode}`}
                    className="block rounded-xl border border-border bg-card p-4 hover:border-foreground/10 transition-all no-underline"
                  >
                    <m.div {...liftHover}>
                      <IconLayoutBoard
                        size={18}
                        stroke={1.5}
                        className="text-muted-foreground mb-2"
                      />
                      <p className="text-sm font-medium text-foreground">
                        BMC Canvas
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        Business model
                      </p>
                    </m.div>
                  </Link>
                ) : (
                  <div className="rounded-xl border border-border bg-card p-4 opacity-50">
                    <IconLayoutBoard
                      size={18}
                      stroke={1.5}
                      className="text-muted-foreground mb-2"
                    />
                    <p className="text-sm font-medium text-foreground">
                      BMC Canvas
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Create a workspace first
                    </p>
                  </div>
                )}
              </m.div>

              <m.div variants={staggerItem}>
                <Link
                  href="/dashboard/log"
                  className="block rounded-xl border border-border bg-card p-4 hover:border-foreground/10 transition-all no-underline"
                >
                  <m.div {...liftHover}>
                    <IconFileText
                      size={18}
                      stroke={1.5}
                      className="text-muted-foreground mb-2"
                    />
                    <p className="text-sm font-medium text-foreground">
                      Export
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Activity & milestones
                    </p>
                  </m.div>
                </Link>
              </m.div>

              <m.div variants={staggerItem}>
                <div className="rounded-xl border border-border bg-card p-4 opacity-50">
                  <IconBrain
                    size={18}
                    stroke={1.5}
                    className="text-muted-foreground mb-2"
                  />
                  <p className="text-sm font-medium text-foreground">
                    AI Analysis
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Coming soon
                  </p>
                </div>
              </m.div>
            </m.div>
          </m.div>

          {/* ── Templates preview ── */}
          <m.div variants={staggerItem}>
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
              Templates
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {["Pitch Deck", "One-Pager", "Milestone Report"].map((name) => (
                <div
                  key={name}
                  className="relative rounded-xl border border-border/50 bg-card p-5 overflow-hidden"
                >
                  <div className="blur-[3px] select-none pointer-events-none">
                    <div className="h-3 w-20 rounded bg-secondary mb-2" />
                    <div className="h-2 w-full rounded bg-secondary/50 mb-1" />
                    <div className="h-2 w-3/4 rounded bg-secondary/50 mb-1" />
                    <div className="h-2 w-1/2 rounded bg-secondary/50" />
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center bg-background/20">
                    <div className="text-center">
                      <IconLock
                        size={14}
                        className="text-muted-foreground/40 mx-auto mb-1"
                      />
                      <span className="text-[10px] text-muted-foreground">
                        {name}
                      </span>
                      <p className="text-[9px] text-muted-foreground/60 mt-0.5">
                        Coming soon
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </m.div>
        </m.div>
      </PageShell>
    </CohortGate>
  );
}
