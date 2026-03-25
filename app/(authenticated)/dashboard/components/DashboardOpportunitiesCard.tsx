"use client";

import { IconBriefcase } from "@tabler/icons-react";
import Link from "next/link";

import { ComingSoon } from "@/components/ui-next/ComingSoon";
import type { Builder, Opportunity } from "@/types/accelerator";

interface DashboardOpportunitiesCardProps {
  builder: Builder;
  opportunities: Opportunity[];
}

export function DashboardOpportunitiesCard({
  builder,
  opportunities,
}: DashboardOpportunitiesCardProps) {
  const matched = opportunities
    .filter((opp) => opp.tags.some((t) => builder.tags.includes(t)))
    .slice(0, 3);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <IconBriefcase size={16} className="text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">
            Opportunities
          </h3>
        </div>
        <Link
          href="/opportunities"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          View all &rarr;
        </Link>
      </div>

      {matched.length > 0 ? (
        <div className="space-y-2">
          {matched.map((opp) => (
            <div
              key={opp.id}
              className="flex items-center justify-between rounded-lg border border-border bg-surface p-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground truncate">
                  {opp.title}
                </p>
                {opp.organization && (
                  <p className="text-[10px] text-muted-foreground">
                    {opp.organization}
                  </p>
                )}
              </div>
              <span className="ml-2 shrink-0 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] text-primary capitalize">
                {opp.type}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          We&apos;ll notify you when opportunities match your tags.
        </p>
      )}

      <div className="space-y-1">
        <ComingSoon label="Open-to signals" />
        <ComingSoon label="Org contexts" />
      </div>
    </div>
  );
}
