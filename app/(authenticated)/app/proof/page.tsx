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

import {
  Badge,
  Button,
  EmptyState,
  MetricTile,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";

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
    return "green";
  }
  if (score >= 50) {
    return "amber";
  }
  return "red";
}

function readinessText(score: number) {
  if (score >= 80) {
    return "text-success";
  }
  if (score >= 50) {
    return "text-warning";
  }
  return "text-destructive";
}

export default function AppProofPage() {
  const { viewState, builder, projects, milestones, vouches, workEntries } =
    useDashboardData();

  if (viewState === "loading") {
    return (
      <PageShell>
        <Skeleton variant="card" className="h-[420px] max-w-[1100px]" />
      </PageShell>
    );
  }

  if (viewState === "error" || viewState === "not-builder" || !builder) {
    return (
      <PageShell>
        <Surface variant="raised" radius="lg" padding="xl" className="max-w-xl">
          <h1 className="text-xl font-semibold text-foreground">
            Proof home unavailable
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary">
            We could not load your builder profile and proof data. Refresh your
            session, then come back here to strengthen your public page.
          </p>
          <Button asChild className="mt-5">
            <Link href="/app/settings">Review account settings</Link>
          </Button>
        </Surface>
      </PageShell>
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
    <PageShell contentClassName="max-w-[1100px]">
      <PageHeader
        eyebrow="Proof"
        title="Proof home"
        description="See which projects are ready to share, what proof is missing, and the next action that makes your work easier to trust."
        actions={
          builder.handle ? (
            <Button asChild variant="secondary">
              <Link href={`/b/${builder.handle}`}>Open public page</Link>
            </Button>
          ) : null
        }
      />

      <div className="grid gap-3 md:grid-cols-3">
        <MetricTile value={projects.length} label="Projects in proof loop" />
        <MetricTile
          value={shareableCount}
          label="Published or link-shareable"
        />
        <MetricTile
          value={`${averageScore}%`}
          label="Average proof readiness"
          className={readinessText(averageScore)}
        />
      </div>

      <div className="mt-6 grid gap-4">
        {projectReadiness.map(
          ({ project, proofStatements, readiness, score }) => (
            <Surface key={project.id} variant="panel" radius="lg" padding="lg">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-lg font-semibold text-foreground">
                      {project.title}
                    </h2>
                    <Badge
                      variant={readinessTone(score)}
                      size="md"
                      animated={false}
                      className="rounded-full font-semibold"
                    >
                      {score}% ready
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-foreground-secondary">
                    {proofStatements[0]}
                  </p>
                  <p className="mt-3 text-sm text-foreground-secondary/75">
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
            </Surface>
          ),
        )}
        {projects.length === 0 && (
          <EmptyState
            title="Add one project to start turning your work into proof."
            action={{ label: "Add project", href: "/app/projects/new" }}
          />
        )}
      </div>
      {projectsNeedingProof > 0 && (
        <p className="mt-4 text-sm text-foreground-secondary">
          {projectsNeedingProof} project
          {projectsNeedingProof === 1 ? "" : "s"} still need stronger proof
          before you use them in applications.
        </p>
      )}
    </PageShell>
  );
}
