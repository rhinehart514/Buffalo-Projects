import Link from "next/link";

import { ProjectAskCard } from "./components/ProjectAskCard";
import { ProjectFooter } from "./components/ProjectFooter";
import {
  ProjectGitHubActivity,
  type GitHubItem,
} from "./components/ProjectGitHubActivity";
import { ProjectHero } from "./components/ProjectHero";
import { ProjectMetricCard } from "./components/ProjectMetricCard";
import { ProjectProofClaims } from "./components/ProjectProofClaims";
import {
  defaultProofStatements,
  getContactLink,
  getInspectSteps,
  publicProofVisibility,
} from "./components/projectProofHelpers";
import { ProjectSkillEvidence } from "./components/ProjectSkillEvidence";
import { ProjectSupportingEvidence } from "./components/ProjectSupportingEvidence";
import { ProjectVouches } from "./components/ProjectVouches";
import { ProjectWorkLog } from "./components/ProjectWorkLog";
import { ProofStat } from "./components/ProofStat";
import {
  formatPacketDate,
  formatRelativeDate,
  sourceLabel,
  toEntryDate,
} from "./components/workEntryHelpers";

import { PublicProofTimeline } from "@/components/ui-next";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import type {
  Builder,
  GitHubStats,
  Project,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";

interface Props {
  builder: Builder;
  project: Project;
  vouches: Vouch[];
  workEntries: WorkEntry[];
  handle: string;
  builderHref: string | null;
  gitHubActivity?: {
    commits: GitHubStats["recentCommits"];
    releases: GitHubStats["releases"];
    language: string | null;
  } | null;
}

export function ProjectPage({
  builder,
  project,
  vouches,
  workEntries,
  handle,
  builderHref,
  gitHubActivity,
}: Props) {
  const projectVouches = vouches.filter(
    (vouch) => !vouch.projectId || vouch.projectId === project.id,
  );
  const hasMetric = !!(project.metricLabel && project.metricValue);
  const hasGitHubActivity = Boolean(
    gitHubActivity &&
      (gitHubActivity.commits.length > 0 || gitHubActivity.releases.length > 0),
  );
  const proofStatements = defaultProofStatements({
    project,
    workEntries,
    vouches: projectVouches,
  });
  const contactLink = getContactLink(builder);
  const supportingUrls = sanitizeEvidenceUrls(
    project.evidenceBindings?.customUrls,
  );
  const hasPreview = Boolean(project.coverImageUrl || project.projectUrl);
  const githubItems: GitHubItem[] = gitHubActivity
    ? [
        ...gitHubActivity.releases.map((release) => ({
          type: "release" as const,
          ...release,
        })),
        ...gitHubActivity.commits.map((commit) => ({
          type: "commit" as const,
          ...commit,
        })),
      ]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 8)
    : [];
  const sortedWorkEntries = [...workEntries].sort(
    (a, b) => toEntryDate(b).getTime() - toEntryDate(a).getTime(),
  );
  const inspectSteps = getInspectSteps({
    project,
    proofStatements,
    workEntries,
    vouches: projectVouches,
    hasMetric,
    supportingUrls,
  });
  const packetAsk =
    project.currentAsk || "Inspect the work and validate the project.";
  const primaryInspectionHref =
    project.projectUrl || project.githubRepoUrl || supportingUrls[0];
  const githubEventCount = gitHubActivity
    ? gitHubActivity.commits.length + gitHubActivity.releases.length
    : 0;
  const evidencePointCount =
    proofStatements.length +
    workEntries.length +
    githubEventCount +
    projectVouches.length +
    supportingUrls.length +
    (project.projectUrl ? 1 : 0) +
    (project.githubRepoUrl ? 1 : 0) +
    (hasMetric ? 1 : 0);
  const evidenceStats = [
    { value: proofStatements.length.toString(), label: "Project claims" },
    { value: workEntries.length.toString(), label: "Work entries" },
    { value: supportingUrls.length.toString(), label: "Supporting links" },
    { value: githubEventCount.toString(), label: "GitHub events" },
    { value: projectVouches.length.toString(), label: "Vouches" },
  ];
  const reviewerTimelineMilestones = proofStatements
    .slice(0, 4)
    .map((statement, index) => ({
      id: `claim-${index}`,
      title: statement,
      description:
        index === 0
          ? "Primary proof claim for this project."
          : "Supporting claim to inspect against artifacts.",
      date: index === 0 ? formatPacketDate(project.lastActiveAt) : undefined,
    }));
  const reviewerTimelineEvidence = [
    project.projectUrl
      ? {
          id: "live-artifact",
          title: "Live artifact",
          sourceType: "Artifact",
          description: project.projectUrl,
          state: "verified" as const,
          freshness: `Updated ${formatPacketDate(project.lastActiveAt)}`,
        }
      : null,
    project.githubRepoUrl
      ? {
          id: "source-repository",
          title: "Source repository",
          sourceType: "Repository",
          description: project.githubRepoUrl,
          state: "verified" as const,
          freshness: gitHubActivity?.language || "Source attached",
        }
      : null,
    ...supportingUrls.slice(0, 3).map((url, index) => ({
      id: `supporting-${index}`,
      title: "Supporting artifact",
      sourceType: "Link",
      description: url,
      state: "verified" as const,
      freshness: "Reviewer-visible",
    })),
    ...sortedWorkEntries.slice(0, 4).map((entry) => ({
      id: `work-${entry.id}`,
      title: entry.title,
      sourceType: sourceLabel(entry),
      description: entry.annotation,
      state: "verified" as const,
      freshness: formatRelativeDate(toEntryDate(entry)),
    })),
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));
  const reviewerTimelineQuestions = [
    {
      id: "current-ask",
      question: "What should the reviewer inspect or respond to first?",
      answer: packetAsk,
      state: "answered" as const,
    },
    {
      id: "contact-path",
      question: "How can the reviewer follow up?",
      answer: contactLink?.label || "Use the shared project context.",
      state: contactLink ? ("answered" as const) : ("open" as const),
    },
  ];

  const hasSkillSection =
    (project.primarySkills?.length ?? 0) > 0 ||
    (project.skillEvidence?.length ?? 0) > 0;

  return (
    <>
      <div className="relative mx-auto max-w-[1120px] space-y-12 px-5 py-16 sm:px-6 md:px-8 md:py-24">
        {/* ── Back link ──────────────────────────────────────────── */}
        {builderHref ? (
          <Link
            href={builderHref}
            className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary hover:text-foreground transition-colors"
          >
            ← {builder.name}
          </Link>
        ) : (
          <p className="text-xs text-foreground-secondary">{builder.name}</p>
        )}

        {/* ── Project hero ──────────────────────────────────────── */}
        <ProjectHero
          builder={builder}
          project={project}
          handle={handle}
          visibility={publicProofVisibility(project)}
          evidencePointCount={evidencePointCount}
          primaryInspectionHref={primaryInspectionHref}
          packetAsk={packetAsk}
          supportingUrls={supportingUrls}
          hasPreview={hasPreview}
          inspectSteps={inspectSteps}
          contactLink={contactLink}
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {evidenceStats.map((stat) => (
            <ProofStat key={stat.label} value={stat.value} label={stat.label} />
          ))}
        </div>

        <PublicProofTimeline
          strongestArtifact={
            primaryInspectionHref
              ? `Start with ${project.projectUrl ? "the live artifact" : project.githubRepoUrl ? "the source repository" : "the first supporting artifact"}, then compare it against the proof claims.`
              : "Start with the project claims, then ask for a live artifact, source link, or vouch."
          }
          milestones={reviewerTimelineMilestones}
          evidence={reviewerTimelineEvidence}
          questions={reviewerTimelineQuestions}
        />

        {/* ── What this shows ─────────────────────────────────── */}
        {proofStatements.length > 0 && (
          <ProjectProofClaims statements={proofStatements} />
        )}

        {/* ── Supporting evidence ──────────────────────────────── */}
        {supportingUrls.length > 0 && (
          <ProjectSupportingEvidence
            urls={supportingUrls}
            handle={handle}
            projectId={project.id}
            projectTitle={project.title}
          />
        )}

        {/* ── Skill evidence map ───────────────────────────────── */}
        {hasSkillSection && <ProjectSkillEvidence project={project} />}

        {/* ── Metric ────────────────────────────────────────────── */}
        {hasMetric && (
          <ProjectMetricCard
            metricLabel={project.metricLabel as string}
            metricValue={project.metricValue as string}
          />
        )}

        {/* ── GitHub Activity ───────────────────────────────────── */}
        {hasGitHubActivity && (
          <ProjectGitHubActivity builder={builder} items={githubItems} />
        )}

        {/* ── Work log timeline ─────────────────────────────────── */}
        {sortedWorkEntries.length > 0 && (
          <ProjectWorkLog entries={sortedWorkEntries} />
        )}

        {/* ── Vouches ───────────────────────────────────────────── */}
        {projectVouches.length > 0 && <ProjectVouches vouches={projectVouches} />}

        {/* ── Current ask ───────────────────────────────────────── */}
        {project.currentAsk && (
          <ProjectAskCard
            currentAsk={project.currentAsk}
            contactLink={contactLink}
          />
        )}

        {/* ── Footer ────────────────────────────────────────────── */}
        <ProjectFooter handle={handle} />
      </div>
    </>
  );
}
