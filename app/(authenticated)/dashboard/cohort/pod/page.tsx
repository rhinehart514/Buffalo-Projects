"use client";

import { IconUsersGroup } from "@tabler/icons-react";
import { m } from "framer-motion";

import { useDashboardData } from "../../hooks/useDashboardData";
import { PodView } from "../../pod/PodView";

import { CohortGate } from "@/components/cohort/CohortGate";
import { PageShell } from "@/components/page-shell";
import { staggerContainer, staggerItem } from "@/lib/animations";

function NoPodPreview() {
  const placeholders = [
    { name: "You", track: "builder" },
    { name: "Pod member", track: "builder" },
    { name: "Pod member", track: "operator" },
  ];

  return (
    <PageShell title="My Pod" subtitle="Pods form in week 1.">
      <div className="space-y-6">
        <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-5 text-center">
          <IconUsersGroup
            size={24}
            stroke={1.5}
            className="text-primary mx-auto mb-2"
          />
          <p className="text-sm font-semibold text-foreground">
            Your pod is forming
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            You&apos;ll be matched with 2-3 other builders for weekly check-ins,
            feedback, and accountability.
          </p>
        </div>

        {/* Preview of what pod looks like */}
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
            Preview
          </p>
          <m.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-3 gap-3"
          >
            {placeholders.map((p, i) => (
              <m.div
                key={i}
                variants={staggerItem}
                className="rounded-xl border border-dashed border-border/50 bg-card/50 p-4 text-center opacity-50"
              >
                <div className="h-8 w-8 rounded-full bg-secondary mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">{p.name}</p>
                <span className="inline-block mt-1 rounded-full bg-secondary px-2 py-0.5 text-[9px] text-muted-foreground">
                  {p.track}
                </span>
              </m.div>
            ))}
          </m.div>
        </div>
      </div>
    </PageShell>
  );
}

export default function CohortPodPage() {
  const { builder, pod, viewState } = useDashboardData();

  if (viewState === "loading") {
    return (
      <CohortGate>
        <PageShell title="My Pod" subtitle="Loading...">
          <div className="h-64 animate-pulse rounded-xl bg-input" />
        </PageShell>
      </CohortGate>
    );
  }

  const hasPod = !!builder?.podId && !!pod;

  return <CohortGate>{hasPod ? <PodView /> : <NoPodPreview />}</CohortGate>;
}
