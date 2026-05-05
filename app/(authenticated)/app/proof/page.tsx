"use client";

import Link from "next/link";

import {
  deriveProofStatements,
  deriveReadiness,
  entriesForProject,
  milestonesForProject,
  nextBestAction,
  vouchesForProject,
} from "../components/proof-model";
import { useDashboardData } from "../hooks/useDashboardData";

import { Button, GlassCard, Skeleton } from "@/components/ui-next";

function readinessScore(readiness: ReturnType<typeof deriveReadiness>) {
  const points = readiness.reduce((total, item) => {
    if (item.level === "Strong") {
      return total + 2;
    }
    if (item.level === "Medium") {
      return total + 1;
    }
    return total;
  }, 0);
  return Math.round((points / (readiness.length * 2)) * 100);
}

function readinessTone(score: number) {
  if (score >= 80) {
    return "text-emerald-300";
  }
  if (score >= 50) {
    return "text-amber-300";
  }
  return "text-[#E85D5D]";
}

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

  if (viewState === "error" || viewState === "not-builder" || !builder) {
    return (
      <div className="min-h-screen px-4 py-8 sm:px-8 md:pl-24">
        <GlassCard animated={false} className="max-w-xl">
          <h1 className="text-xl font-semibold text-[#EAEDF3]">
            Proof home unavailable
          </h1>
          <p className="mt-2 text-sm text-[#8B8FA5]">
            We could not load your builder profile and proof data. Refresh your
            session, then come back here to strengthen your public page.
          </p>
          <Button asChild className="mt-5">
            <Link href="/app/settings">Review account settings</Link>
          </Button>
        </GlassCard>
      </div>
    );
  }

  const projectReadiness = projects.map((project) => {
    const projectEntries = entriesForProject(workEntries, project.id);
    const projectMilestones = milestonesForProject(milestones, project.id);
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
    const score = readinessScore(readiness);
    return {
      project,
      proofStatements,
      readiness,
      score,
      missingCount: readiness.filter((item) => item.level === "Missing").length,
    };
  });

  const averageScore =
    projectReadiness.length > 0
      ? Math.round(
          projectReadiness.reduce((total, item) => total + item.score, 0) /
            projectReadiness.length,
        )
      : 0;
  const shareableCount = projects.filter(
    (project) => project.privacy === "public" || project.privacy === "link",
  ).length;
  const projectsNeedingProof = projectReadiness.filter(
    (item) => item.missingCount > 0,
  ).length;

  return (
    <div className="min-h-screen px-4 py-8 sm:px-8 md:pl-24">
      <div className="mx-auto max-w-[1100px]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold text-[#EAEDF3]">Proof home</h1>
            <p className="mt-1 max-w-2xl text-sm text-[#8B8FA5]">
              See which projects are ready to share, what proof is missing, and
              the next action that makes your work easier to trust.
            </p>
          </div>
          {builder.handle && (
            <Button asChild variant="secondary">
              <Link href={`/b/${builder.handle}`}>Open public page</Link>
            </Button>
          )}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <GlassCard animated={false}>
            <p className="text-3xl font-bold text-[#EAEDF3]">
              {projects.length}
            </p>
            <p className="mt-1 text-sm text-[#8B8FA5]">
              Projects in proof loop
            </p>
          </GlassCard>
          <GlassCard animated={false}>
            <p className="text-3xl font-bold text-[#EAEDF3]">
              {shareableCount}
            </p>
            <p className="mt-1 text-sm text-[#8B8FA5]">
              Published or link-shareable
            </p>
          </GlassCard>
          <GlassCard animated={false}>
            <p className={`text-3xl font-bold ${readinessTone(averageScore)}`}>
              {averageScore}%
            </p>
            <p className="mt-1 text-sm text-[#8B8FA5]">
              Average proof readiness
            </p>
          </GlassCard>
        </div>

        <div className="mt-6 grid gap-4">
          {projectReadiness.map(
            ({ project, proofStatements, readiness, score }) => {
              return (
                <GlassCard key={project.id} animated={false}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-lg font-semibold text-[#EAEDF3]">
                          {project.title}
                        </h2>
                        <span
                          className={`rounded-full border border-[#FFFFFF10] bg-[#FFFFFF05] px-2.5 py-1 text-xs font-semibold ${readinessTone(
                            score,
                          )}`}
                        >
                          {score}% ready
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#8B8FA5]">
                        {proofStatements[0]}
                      </p>
                      <p className="mt-3 text-sm text-[#5C6078]">
                        Next: {nextBestAction(readiness)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild variant="secondary">
                        <Link href={`/app/projects/${project.id}/readiness`}>
                          Strengthen proof
                        </Link>
                      </Button>
                      <Button asChild variant="secondary">
                        <Link href={`/app/projects/${project.id}/share`}>
                          Share
                        </Link>
                      </Button>
                    </div>
                  </div>
                </GlassCard>
              );
            },
          )}
          {projects.length === 0 && (
            <GlassCard animated={false}>
              <p className="text-sm text-[#8B8FA5]">
                Add one project to start turning your work into proof.
              </p>
              <Button asChild className="mt-4">
                <Link href="/app/projects/new">Add project</Link>
              </Button>
            </GlassCard>
          )}
        </div>
        {projectsNeedingProof > 0 && (
          <p className="mt-4 text-sm text-[#8B8FA5]">
            {projectsNeedingProof} project
            {projectsNeedingProof === 1 ? "" : "s"} still need stronger proof
            before you use them in applications.
          </p>
        )}
      </div>
    </div>
  );
}
