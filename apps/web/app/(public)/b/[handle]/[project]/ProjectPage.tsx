import Link from "next/link";

import { AgentBriefCard } from "./components/AgentBriefCard";
import { KeyboardNav } from "./components/KeyboardNav";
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
import { SectionRail, type RailSection } from "./components/SectionRail";
import { StickyContactBar } from "./components/StickyContactBar";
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
} from "@/types/domain";

interface Props {
  builder: Builder;
  project: Project;
  vouches: Vouch[];
  workEntries: WorkEntry[];
  handle: string;
  builderHref: string | null;
  projectPageUrl: string;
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
  projectPageUrl,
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
    { value: proofStatements.length.toString(), label: "Work signals" },
    { value: workEntries.length.toString(), label: "Work entries" },
    { value: supportingUrls.length.toString(), label: "Source links" },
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
          ? "Primary work signal for this project."
          : "Supporting signal to inspect against sources.",
      date: index === 0 ? formatPacketDate(project.lastActiveAt) : undefined,
    }));
  const reviewerTimelineEvidence = [
    project.projectUrl
      ? {
          id: "live-artifact",
          title: "Live work",
          sourceType: "Live source",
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
      title: "Supporting source",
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
  const hasAskSection = Boolean(project.currentAsk);
  const hasProofStatements = proofStatements.length > 0;
  const hasSupportingUrls = supportingUrls.length > 0;
  const hasWorkLog = sortedWorkEntries.length > 0;
  const hasVouches = projectVouches.length > 0;

  // ─────────────────────────────────────────────────────────────
  // Section registry. Only sections that actually render content
  // get an entry in the rail / keyboard nav. Order here = scroll
  // order, so changes to layout below should be reflected here.
  // ─────────────────────────────────────────────────────────────
  const sections: RailSection[] = [
    { id: "hero", label: "Overview" },
    { id: "for-ai", label: "For AI" },
    ...(hasProofStatements ? [{ id: "claims", label: "Signals" }] : []),
    { id: "timeline", label: "Timeline" },
    ...(hasAskSection ? [{ id: "ask", label: "Ask" }] : []),
    ...(hasSupportingUrls ? [{ id: "evidence", label: "Sources" }] : []),
    ...(hasSkillSection ? [{ id: "skills", label: "Skills" }] : []),
    ...(hasMetric ? [{ id: "metric", label: "Impact" }] : []),
    ...(hasGitHubActivity ? [{ id: "github", label: "Activity" }] : []),
    ...(hasWorkLog ? [{ id: "work-log", label: "Work log" }] : []),
    ...(hasVouches ? [{ id: "vouches", label: "Vouches" }] : []),
  ];

  return (
    <>
      <div className="relative mx-auto flex max-w-[1120px] flex-col gap-12 px-5 py-16 sm:px-6 md:px-8 md:py-24">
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
        <section id="hero" className="scroll-mt-24">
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
            projectPageUrl={projectPageUrl}
          />

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {evidenceStats.map((stat) => (
              <ProofStat
                key={stat.label}
                value={stat.value}
                label={stat.label}
              />
            ))}
          </div>
        </section>

        {/* ── For AI evaluators ──────────────────────────────────── */}
        <AgentBriefCard
          builder={builder}
          project={project}
          vouches={projectVouches}
          workEntries={sortedWorkEntries}
          projectPageUrl={projectPageUrl}
        />

        {/* ── Work signals (moved up — what the work demonstrates) ─ */}
        {hasProofStatements && (
          <section id="claims" className="scroll-mt-24">
            <ProjectProofClaims statements={proofStatements} />
          </section>
        )}

        {/* ── Reviewer timeline ──────────────────────────────────── */}
        <section id="timeline" className="scroll-mt-24">
          <PublicProofTimeline
            strongestArtifact={
              primaryInspectionHref
                ? `Start with ${project.projectUrl ? "the live work" : project.githubRepoUrl ? "the source repository" : "the first supporting source"}, then compare it against the work log.`
                : "Start with the work signals, then ask for a live source, source link, or vouch."
            }
            milestones={reviewerTimelineMilestones}
            evidence={reviewerTimelineEvidence}
            questions={reviewerTimelineQuestions}
          />
        </section>

        {/* ── Current ask (moved up — the highest-value action) ─── */}
        {hasAskSection && (
          <section id="ask" className="scroll-mt-24">
            <ProjectAskCard
              currentAsk={project.currentAsk as string}
              contactLink={contactLink}
              handle={handle}
              projectId={project.id}
            />
          </section>
        )}

        {/* ── Supporting sources ───────────────────────────────── */}
        {hasSupportingUrls && (
          <section id="evidence" className="scroll-mt-24">
            <ProjectSupportingEvidence
              urls={supportingUrls}
              handle={handle}
              projectId={project.id}
              projectTitle={project.title}
            />
          </section>
        )}

        {/* ── Skill source map ─────────────────────────────────── */}
        {hasSkillSection && (
          <section id="skills" className="scroll-mt-24">
            <ProjectSkillEvidence project={project} />
          </section>
        )}

        {/* ── Headline metric ────────────────────────────────────── */}
        {hasMetric && (
          <section id="metric" className="scroll-mt-24">
            <ProjectMetricCard
              metricLabel={project.metricLabel as string}
              metricValue={project.metricValue as string}
            />
          </section>
        )}

        {/* ── GitHub Activity ───────────────────────────────────── */}
        {hasGitHubActivity && (
          <section id="github" className="scroll-mt-24">
            <ProjectGitHubActivity builder={builder} items={githubItems} />
          </section>
        )}

        {/* ── Work log timeline ─────────────────────────────────── */}
        {hasWorkLog && (
          <section id="work-log" className="scroll-mt-24">
            <ProjectWorkLog entries={sortedWorkEntries} />
          </section>
        )}

        {/* ── Vouches ───────────────────────────────────────────── */}
        {hasVouches && (
          <section id="vouches" className="scroll-mt-24">
            <ProjectVouches vouches={projectVouches} />
          </section>
        )}

        {/* ── Footer ────────────────────────────────────────────── */}
        <ProjectFooter handle={handle} builderHref={builderHref} />
      </div>

      {/* Off-flow chrome */}
      <SectionRail sections={sections} />
      <StickyContactBar
        contactLink={contactLink}
        projectTitle={project.title}
        handle={handle}
        projectId={project.id}
      />
      <KeyboardNav sections={sections} topHref={builderHref} />
    </>
  );
}
