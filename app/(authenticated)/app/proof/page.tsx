"use client";

import Link from "next/link";

import { useDashboardData } from "../../dashboard/hooks/useDashboardData";
import {
  deriveProofStatements,
  deriveReadiness,
  entriesForProject,
  milestonesForProject,
  nextBestAction,
  vouchesForProject,
} from "../components/proof-model";

import { Button, GlassCard, Skeleton } from "@/components/ui-next";

export default function AppProofPage() {
  const { viewState, builder, projects, milestones, vouches, workEntries } =
    useDashboardData();

  if (viewState === "loading") {
    return (
      <div className="px-4 py-8 sm:px-8 md:pl-24">
        <Skeleton variant="card" className="h-[420px] max-w-[1100px]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-8 md:pl-24">
      <div className="mx-auto max-w-[1100px]">
        <h1 className="text-[28px] font-bold text-[#EAEDF3]">Proof graph</h1>
        <p className="mt-1 text-sm text-[#8B8FA5]">
          Cross-project evidence, readiness, and next actions.
        </p>
        <div className="mt-6 grid gap-4">
          {projects.map((project) => {
            const projectEntries = entriesForProject(workEntries, project.id);
            const projectMilestones = milestonesForProject(
              milestones,
              project.id,
            );
            const projectVouches = vouchesForProject(vouches, project.id);
            const proofStatements = deriveProofStatements({
              project,
              milestones: projectMilestones,
              entries: projectEntries,
              vouches: projectVouches,
            });
            const readiness = deriveReadiness({
              project,
              milestones: projectMilestones,
              entries: projectEntries,
              vouches: projectVouches,
            });
            return (
              <GlassCard key={project.id} animated={false}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-[#EAEDF3]">
                      {project.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#8B8FA5]">
                      {proofStatements[0]}
                    </p>
                    <p className="mt-3 text-sm text-[#5C6078]">
                      Next: {nextBestAction(readiness)}
                    </p>
                  </div>
                  <Button asChild variant="secondary">
                    <Link href={`/app/projects/${project.id}/readiness`}>
                      Review
                    </Link>
                  </Button>
                </div>
              </GlassCard>
            );
          })}
          {projects.length === 0 && (
            <GlassCard animated={false}>
              <p className="text-sm text-[#8B8FA5]">
                Add a project to start building your proof graph.
              </p>
              <Button asChild className="mt-4">
                <Link href="/app/projects/new">Add project</Link>
              </Button>
            </GlassCard>
          )}
        </div>
        {builder?.handle && (
          <Button asChild variant="secondary" className="mt-6">
            <Link href={`/b/${builder.handle}`}>Open public proof home</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
