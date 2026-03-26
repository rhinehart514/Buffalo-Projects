"use client";

import { IconBriefcase } from "@tabler/icons-react";
import Link from "next/link";

import { PageShell } from "@/components/page-shell";

export function OpportunitiesScreen() {
  return (
    <PageShell
      title="Opportunities"
      subtitle="Grants, internships, events, and resources from the Buffalo ecosystem"
      maxWidth="3xl"
    >
      <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center space-y-4">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <IconBriefcase size={24} stroke={1.5} className="text-primary" />
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground">Coming soon</p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Opportunities matched to your projects and skills — internships,
            grants, mentorships, and more from the Buffalo ecosystem.
          </p>
        </div>
        <Link
          href="/opportunities"
          className="inline-block text-xs text-primary hover:text-primary/80 transition-colors"
        >
          Browse the public board →
        </Link>
      </div>
    </PageShell>
  );
}
