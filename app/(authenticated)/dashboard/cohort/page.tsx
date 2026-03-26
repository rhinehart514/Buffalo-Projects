"use client";

import Link from "next/link";
import { IconTool, IconUsersGroup, IconBook } from "@tabler/icons-react";

import { CohortGate } from "@/components/cohort/CohortGate";
import { PageShell } from "@/components/page-shell";

export default function CohortHomePage() {
  return (
    <CohortGate>
      <PageShell title="Cohort Home" subtitle="Your cohort at a glance.">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/dashboard/cohort/tools"
            className="rounded-xl border border-border bg-card p-5 hover:border-primary/30 hover:bg-primary/[0.04] transition-all no-underline block"
          >
            <IconTool size={20} stroke={1.5} className="text-primary mb-2" />
            <p className="text-sm font-semibold text-foreground">Tools</p>
            <p className="text-xs text-muted-foreground mt-1">
              Workspaces, documents, and export
            </p>
          </Link>
          <Link
            href="/dashboard/cohort/pod"
            className="rounded-xl border border-border bg-card p-5 hover:border-primary/30 hover:bg-primary/[0.04] transition-all no-underline block"
          >
            <IconUsersGroup size={20} stroke={1.5} className="text-primary mb-2" />
            <p className="text-sm font-semibold text-foreground">My Pod</p>
            <p className="text-xs text-muted-foreground mt-1">
              Your pod members and activity
            </p>
          </Link>
          <Link
            href="/dashboard/cohort/resources"
            className="rounded-xl border border-border bg-card p-5 hover:border-primary/30 hover:bg-primary/[0.04] transition-all no-underline block"
          >
            <IconBook size={20} stroke={1.5} className="text-primary mb-2" />
            <p className="text-sm font-semibold text-foreground">Resources</p>
            <p className="text-xs text-muted-foreground mt-1">
              Buffalo resources and AI training
            </p>
          </Link>
        </div>
      </PageShell>
    </CohortGate>
  );
}
