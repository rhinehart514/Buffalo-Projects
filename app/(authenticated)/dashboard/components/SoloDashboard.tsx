"use client";

import Link from "next/link";

import { DashboardExportCard } from "./DashboardExportCard";
import { DashboardIntegrationsCard } from "./DashboardIntegrationsCard";
import { DashboardLogWork } from "./DashboardLogWork";
import { DashboardMetricCard } from "./DashboardMetricCard";
import { DashboardNetworkCard } from "./DashboardNetworkCard";
import { DashboardOpportunitiesCard } from "./DashboardOpportunitiesCard";
import { DashboardProofCard } from "./DashboardProofCard";
import { DashboardViewsCard } from "./DashboardViewsCard";
import { DashboardVouchCard } from "./DashboardVouchCard";

import type {
  Builder,
  Opportunity,
  Week,
  WeeklyMilestone,
} from "@/types/accelerator";

interface SoloDashboardProps {
  builder: Builder;
  displayName: string;
  milestones: WeeklyMilestone[];
  opportunities: Opportunity[];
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
}

export function SoloDashboard({
  builder,
  displayName,
  milestones,
  opportunities,
  onSubmitMilestone,
  onUpdateMilestone,
}: SoloDashboardProps) {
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
              {milestones.length} milestone{milestones.length !== 1 ? "s" : ""}{" "}
              shipped &middot;{" "}
              <Link
                href={`/b/${builder.handle}`}
                className="text-primary hover:text-primary/80 transition-colors no-underline"
              >
                View proof page &rarr;
              </Link>
            </p>
          </div>

          {/* Card Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* 1. Proof Page — spans 2 cols on lg */}
            <div className="lg:col-span-2">
              <DashboardProofCard builder={builder} />
            </div>

            {/* 2. Log Work */}
            <DashboardLogWork
              builder={builder}
              milestones={milestones}
              onSubmitMilestone={onSubmitMilestone}
              onUpdateMilestone={onUpdateMilestone}
            />

            {/* 3. Views & Discovery */}
            <DashboardViewsCard handle={builder.handle} />

            {/* 4. Integrations */}
            <DashboardIntegrationsCard builder={builder} />

            {/* 5. Impact Metric */}
            <DashboardMetricCard builder={builder} />

            {/* 6. Opportunities */}
            <DashboardOpportunitiesCard
              builder={builder}
              opportunities={opportunities}
            />

            {/* 7. Vouches */}
            <DashboardVouchCard handle={builder.handle} vouchCount={0} />

            {/* 8. Export & Badges */}
            <DashboardExportCard handle={builder.handle} />

            {/* 9. Your Network — coming soon */}
            <DashboardNetworkCard />
          </div>
        </div>
      </div>
    </div>
  );
}
