"use client";

import Link from "next/link";

import { CohortGate } from "@/components/cohort/CohortGate";
import { PageShell } from "@/components/page-shell";

export default function CohortToolsPage() {
  return (
    <CohortGate>
      <PageShell title="Tools" subtitle="Workspaces, documents, and export.">
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Workspace tools are coming soon.
          </p>
          <Link
            href="/dashboard/cohort"
            className="text-sm text-primary hover:text-primary/80 transition-colors mt-2 inline-block"
          >
            Back to Cohort Home
          </Link>
        </div>
      </PageShell>
    </CohortGate>
  );
}
