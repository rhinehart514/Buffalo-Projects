import Link from "next/link";

import { ShareButton } from "../ShareButton";

import { ClickableArtifactLinks } from "./ClickableArtifactLinks";
import { SupportingEvidenceLinks } from "./SupportingEvidenceLinks";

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

function sourceLabel(entry: WorkEntry): string {
  switch (entry.source) {
    case "github_commit":
      return "GitHub";
    case "github_release":
      return "Release";
    case "gbp_review":
    case "gbp_milestone":
      return "Google Business";
    case "linkedin_import":
    case "linkedin_post":
      return "LinkedIn";
    case "square_order":
    case "square_catalog":
      return "Square";
    case "instagram_post":
    case "instagram_metric":
      return "Instagram";
    case "substack_post":
    case "substack_subscriber":
      return "Substack";
    case "manual":
      return "Manual";
    default:
      return "Work";
  }
}

function sourceIcon(entry: WorkEntry): string {
  switch (entry.source) {
    case "github_commit":
    case "github_release":
      return "G";
    case "gbp_review":
    case "gbp_milestone":
      return "GB";
    case "linkedin_import":
    case "linkedin_post":
      return "Li";
    case "square_order":
    case "square_catalog":
      return "Sq";
    case "instagram_post":
    case "instagram_metric":
      return "Ig";
    case "substack_post":
    case "substack_subscriber":
      return "Su";
    default:
      return "•";
  }
}

function formatRelativeDate(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    return "Today";
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  if (diffDays < 30) {
    return `${Math.floor(diffDays / 7)}w ago`;
  }
  if (diffDays < 365) {
    return `${Math.floor(diffDays / 30)}mo ago`;
  }
  return `${Math.floor(diffDays / 365)}y ago`;
}

function formatGitHubDate(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) {
    return "Today";
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  if (diffDays < 30) {
    return `${Math.floor(diffDays / 7)}w ago`;
  }
  return `${Math.floor(diffDays / 30)}mo ago`;
}

function formatPacketDate(value: Date | string | undefined): string {
  if (!value) {
    return "No date yet";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No date yet";
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function defaultProofStatements({
  project,
  workEntries,
  vouches,
}: {
  project: Project;
  workEntries: WorkEntry[];
  vouches: Vouch[];
}) {
  if (project.proofStatements?.length) {
    return project.proofStatements;
  }

  const statements: string[] = [];
  if (project.projectUrl) {
    statements.push("Shipped an inspectable project that reviewers can open.");
  }
  if (
    project.githubRepoUrl ||
    workEntries.some((entry) => entry.source.startsWith("github"))
  ) {
    statements.push("Connected implementation activity to the project record.");
  }
  if (workEntries.length > 0) {
    statements.push("Documented progress through evidence-backed work logs.");
  }
  if (vouches.length > 0) {
    statements.push(
      "Collected external validation tied to the builder's work.",
    );
  }
  if (project.metricLabel && project.metricValue) {
    statements.push(
      `Reported a concrete outcome: ${project.metricValue} ${project.metricLabel}.`,
    );
  }
  return statements;
}

function getContactLink(builder: Builder) {
  const links = builder.socialLinks;
  if (links?.linkedin) {
    return { href: links.linkedin, label: "Contact on LinkedIn" };
  }
  if (links?.website) {
    return { href: links.website, label: "Contact / collaborate" };
  }
  if (links?.github) {
    return { href: links.github, label: "View GitHub" };
  }
  if (links?.twitter) {
    return { href: links.twitter, label: "Contact on X" };
  }
  return null;
}

function proofPacketVisibility(project: Project): string {
  if (project.privacy === "link") {
    return "Link-only project";
  }
  if (project.privacy === "public") {
    return "Public project";
  }
  return "Private project";
}

function uniqueLabels(labels: Array<string | null | undefined>): string[] {
  return [
    ...new Set(labels.filter((label): label is string => Boolean(label))),
  ];
}

function toEntryDate(entry: WorkEntry): Date {
  return entry.occurredAt instanceof Date
    ? entry.occurredAt
    : new Date(entry.occurredAt);
}

function SectionHeader({
  label,
  title,
  detail,
  count,
}: {
  label: string;
  title: string;
  detail?: string;
  count?: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-pen-text-tertiary">
          {label}
        </p>
        <h2 className="mt-2 text-[22px] font-semibold text-foreground">
          {title}
        </h2>
        {detail ? (
          <p className="mt-2 max-w-[640px] text-[13px] leading-5 text-foreground-secondary">
            {detail}
          </p>
        ) : null}
      </div>
      {count ? (
        <span className="rounded-full border border-glass-border bg-glass-fill px-3 py-1 text-[12px] text-foreground-secondary">
          {count}
        </span>
      ) : null}
    </div>
  );
}

interface InspectStep {
  label: string;
  detail: string;
}

function getInspectSteps({
  project,
  proofStatements,
  workEntries,
  vouches,
  hasMetric,
  supportingUrls,
}: {
  project: Project;
  proofStatements: string[];
  workEntries: WorkEntry[];
  vouches: Vouch[];
  hasMetric: boolean;
  supportingUrls: string[];
}): InspectStep[] {
  const steps: InspectStep[] = [];

  if (project.projectUrl) {
    steps.push({
      label: "Try the live artifact",
      detail: "Open the working project before reading the claims.",
    });
  }
  if (project.githubRepoUrl) {
    steps.push({
      label: "Inspect the source",
      detail: "Check implementation evidence and recent technical choices.",
    });
  }
  if (supportingUrls.length > 0) {
    steps.push({
      label: "Review supporting artifacts",
      detail: "Open the docs, decks, prototypes, or research behind the claim.",
    });
  }
  if (proofStatements.length > 0) {
    steps.push({
      label: "Scan project claims",
      detail: "See what this builder says the work demonstrates.",
    });
  }
  if (hasMetric) {
    steps.push({
      label: "Review the outcome",
      detail: "Look for the concrete signal attached to the work.",
    });
  }
  if (vouches.length > 0) {
    steps.push({
      label: "Read witness context",
      detail: "Use external validation to check what was observed.",
    });
  }
  if (workEntries.length > 0) {
    steps.push({
      label: "Trace the work log",
      detail: "Follow the captured activity behind the project page.",
    });
  }

  return steps.length > 0
    ? steps.slice(0, 4)
    : [
        {
          label: "Read the project summary",
          detail: "Start with the builder's context, then ask for evidence.",
        },
      ];
}

function ProofStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-overlay border border-white/[0.07] bg-white/[0.035] px-4 py-3">
      <p className="text-[24px] font-semibold leading-none text-foreground">
        {value}
      </p>
      <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-pen-text-tertiary">
        {label}
      </p>
    </div>
  );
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
  const labels = uniqueLabels([
    gitHubActivity?.language,
    project.stage,
    project.category,
    project.builderRole,
  ]);
  const supportingUrls = sanitizeEvidenceUrls(
    project.evidenceBindings?.customUrls,
  );
  const hasPreview = Boolean(project.coverImageUrl || project.projectUrl);
  const githubItems = gitHubActivity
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

  return (
    <>
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[500px] overflow-hidden"
      >
        <div className="absolute left-1/2 top-[100px] h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-glow-accent opacity-50 blur-3xl" />
      </div>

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
        <section className="overflow-hidden rounded-3xl border border-glass-border-strong bg-glass-fill shadow-2xl shadow-black/30 backdrop-blur-surface">
          {/* Cover / preview */}
          <div
            className={`grid gap-0 ${
              hasPreview
                ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]"
                : ""
            }`}
          >
            {hasPreview && (
              <div className="border-b border-glass-border bg-background lg:border-b-0 lg:border-r">
                {project.coverImageUrl && !project.projectUrl ? (
                  <div className="aspect-video h-full min-h-[260px] overflow-hidden lg:aspect-auto">
                    <img
                      src={project.coverImageUrl}
                      alt={project.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
                {project.projectUrl ? (
                  <div className="relative aspect-video h-full min-h-[260px] overflow-hidden bg-glass-fill backdrop-blur-surface lg:aspect-auto">
                    <iframe
                      src={project.projectUrl}
                      title={`${project.title} preview`}
                      className="h-full w-full border-0 pointer-events-none"
                      sandbox="allow-scripts allow-same-origin"
                      loading="lazy"
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <div className="absolute inset-0" aria-hidden="true" />
                  </div>
                ) : null}
              </div>
            )}

            <div className="space-y-6 p-5 sm:p-7">
              {labels.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {labels.map((label) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-glass-border bg-glass-fill px-3 py-1 text-xs text-foreground-secondary"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              )}

              <div>
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary/80">
                  Project page for review
                </p>
                <h1 className="text-[32px] font-semibold leading-[1.05] text-foreground sm:text-[44px]">
                  {project.title}
                </h1>
                {project.description && (
                  <p className="mt-4 max-w-prose text-[15px] leading-7 text-foreground-secondary">
                    {project.description}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-glass-border bg-background/45 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-pen-text-tertiary">
                      Reviewer brief
                    </p>
                    <p className="mt-2 text-sm leading-6 text-foreground">
                      {packetAsk}
                    </p>
                  </div>
                  <span className="w-fit shrink-0 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary">
                    {proofPacketVisibility(project)}
                  </span>
                </div>
                <div className="mt-4 grid gap-2 text-[11px] text-foreground-secondary sm:grid-cols-3">
                  <span className="rounded-input border border-glass-border bg-glass-fill px-3 py-2">
                    Updated {formatPacketDate(project.lastActiveAt)}
                  </span>
                  <span className="rounded-input border border-glass-border bg-glass-fill px-3 py-2">
                    {evidencePointCount} evidence point
                    {evidencePointCount === 1 ? "" : "s"}
                  </span>
                  <span className="rounded-input border border-glass-border bg-glass-fill px-3 py-2">
                    {projectVouches.length} witness
                    {projectVouches.length === 1 ? "" : "es"}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-glass-border bg-glass-fill p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-pen-text-tertiary">
                  Inspect first
                </p>
                <ol className="mt-3 space-y-3">
                  {inspectSteps.map((step, index) => (
                    <li key={step.label} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-glass-border bg-background text-[11px] font-semibold text-foreground">
                        {index + 1}
                      </span>
                      <span>
                        <span className="block text-sm font-medium text-foreground">
                          {step.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-foreground-secondary">
                          {step.detail}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <ClickableArtifactLinks
                githubRepoUrl={project.githubRepoUrl}
                projectUrl={project.projectUrl}
                supportingUrls={supportingUrls}
                handle={handle}
                projectId={project.id}
                projectTitle={project.title}
              />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
                {evidenceStats.map((stat) => (
                  <ProofStat
                    key={stat.label}
                    value={stat.value}
                    label={stat.label}
                  />
                ))}
              </div>

              <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-5">
                <ShareButton />
                {contactLink ? (
                  <a
                    href={contactLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 w-fit items-center rounded-full border border-glass-border-strong bg-glass-fill px-5 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-elevated"
                  >
                    {contactLink.label}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* ── What this shows ─────────────────────────────────── */}
        {proofStatements.length > 0 && (
          <div className="space-y-4">
            <SectionHeader
              label="What this shows"
              title="Claims backed by artifacts."
              detail="The statements below summarize why this project matters and where the evidence comes from."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {proofStatements.map((statement) => (
                <div
                  key={statement}
                  className="rounded-card border border-glass-border bg-glass-fill px-4 py-4 text-sm leading-6 text-foreground"
                >
                  {statement}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Supporting evidence ──────────────────────────────── */}
        {supportingUrls.length > 0 && (
          <div className="space-y-4">
            <SectionHeader
              label="Supporting evidence"
              title="Artifacts behind the claims."
              detail="These links give reviewers more source material without exposing private editor access."
              count={`${supportingUrls.length} link${supportingUrls.length === 1 ? "" : "s"}`}
            />
            <SupportingEvidenceLinks
              urls={supportingUrls}
              handle={handle}
              projectId={project.id}
              projectTitle={project.title}
            />
          </div>
        )}

        {/* ── Skill evidence map ───────────────────────────────── */}
        {((project.primarySkills?.length ?? 0) > 0 ||
          (project.skillEvidence?.length ?? 0) > 0) && (
          <div className="space-y-4">
            <SectionHeader
              label="Skills demonstrated"
              title="Skill claims with evidence."
              count={`${project.skillEvidence?.length ?? project.primarySkills?.length ?? 0} skill${(project.skillEvidence?.length ?? project.primarySkills?.length ?? 0) === 1 ? "" : "s"}`}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {(project.skillEvidence?.length
                ? project.skillEvidence
                : (project.primarySkills ?? []).map((skill) => ({
                    skill,
                    evidence: "Linked to this project page.",
                  }))
              ).map((item) => (
                <div
                  key={`${item.skill}-${item.evidence}`}
                  className="rounded-overlay border border-glass-border bg-glass-fill px-4 py-4"
                >
                  <p className="text-sm font-medium text-foreground">
                    {item.skill}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-foreground-secondary">
                    {item.evidence}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Metric ────────────────────────────────────────────── */}
        {hasMetric && (
          <div className="rounded-3xl border border-glass-accent-border bg-primary-subtle p-6 shadow-xl shadow-primary/5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-pen-text-tertiary">
              Outcome metric
            </p>
            <p className="text-3xl font-bold text-foreground">
              {project.metricValue}
            </p>
            <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              {project.metricLabel}
            </p>
          </div>
        )}

        {/* ── GitHub Activity ───────────────────────────────────── */}
        {hasGitHubActivity && (
          <div className="space-y-4">
            <SectionHeader
              label="GitHub activity"
              title="Implementation trail."
              detail="Recent commits and releases are filtered to this project's repository."
              count={`${githubItems.length} event${githubItems.length === 1 ? "" : "s"}`}
            />
            <div className="divide-y divide-glass-border overflow-hidden rounded-card border border-glass-border bg-glass-fill">
              {githubItems.map((item) =>
                item.type === "release" ? (
                  <div
                    key={`${item.repo}-${item.tag}`}
                    className="flex items-start gap-3 px-4 py-3.5"
                  >
                    <span className="mt-0.5 shrink-0 rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[9px] font-mono text-primary">
                      tag
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">
                        <span className="font-medium">{item.tag}</span>
                        {item.name && item.name !== item.tag ? (
                          <span className="text-pen-text-tertiary">
                            {" "}
                            / {item.name}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[10px] text-pen-text-tertiary">
                        {item.repo} / {formatGitHubDate(item.date)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    key={item.sha}
                    className="flex items-start gap-3 px-4 py-3.5"
                  >
                    <span className="mt-0.5 text-[10px] text-foreground/30 font-mono shrink-0 w-5">
                      C
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground-secondary">
                        {builder.githubUsername ? (
                          <a
                            href={`https://github.com/${builder.githubUsername}/${item.repo}/commit/${item.sha}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-foreground transition-colors no-underline"
                          >
                            {item.message}
                          </a>
                        ) : (
                          item.message
                        )}
                      </p>
                      <p className="text-[10px] text-pen-text-tertiary">
                        {item.repo} / {formatGitHubDate(item.date)}
                      </p>
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
        )}

        {/* ── Work log timeline ─────────────────────────────────── */}
        {sortedWorkEntries.length > 0 && (
          <div className="space-y-4">
            <SectionHeader
              label="Work log"
              title="Timeline of captured work."
              count={`${sortedWorkEntries.length} update${sortedWorkEntries.length === 1 ? "" : "s"}`}
            />
            <div className="relative space-y-3 pl-4 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-white/[0.08] sm:pl-5 sm:before:left-[9px]">
              {sortedWorkEntries.map((entry) => {
                const d = toEntryDate(entry);
                return (
                  <div
                    key={entry.id}
                    className="relative flex flex-col gap-3 rounded-card border border-glass-border bg-glass-fill px-4 py-3.5 sm:flex-row sm:items-start"
                  >
                    <span className="absolute -left-[21px] top-5 h-2.5 w-2.5 rounded-full border border-primary/50 bg-primary shadow-[0_0_0_5px_hsl(var(--primary-subtle))] sm:-left-[25px]" />
                    {/* Source badge */}
                    <span className="w-fit shrink-0 rounded-full border border-glass-border px-2 py-1 text-[9px] font-mono uppercase tracking-wide text-foreground-secondary">
                      {sourceIcon(entry)}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm text-foreground">{entry.title}</p>
                      {entry.annotation && (
                        <p className="text-xs leading-5 text-foreground-secondary">
                          {entry.annotation}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 space-y-0.5 text-left sm:text-right">
                      <p className="text-[10px] text-foreground-secondary">
                        {formatRelativeDate(d)}
                      </p>
                      <p className="text-[9px] font-mono uppercase tracking-wide text-pen-text-tertiary">
                        {sourceLabel(entry)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Vouches ───────────────────────────────────────────── */}
        {projectVouches.length > 0 && (
          <div className="space-y-4">
            <SectionHeader
              label="Vouches"
              title="Outside validation."
              detail="Named people can validate the contribution, outcome, and context."
              count={`${projectVouches.length} vouch${projectVouches.length === 1 ? "" : "es"}`}
            />
            <div className="grid gap-3">
              {projectVouches.map((v) => (
                <div
                  key={v.id}
                  className="space-y-2 rounded-card border border-glass-border bg-glass-fill px-5 py-4 backdrop-blur-surface"
                >
                  {v.text && (
                    <p className="text-[15px] leading-7 text-foreground">
                      &ldquo;{v.text}&rdquo;
                    </p>
                  )}
                  {v.contribution && (
                    <p className="text-xs text-foreground-secondary">
                      {v.contribution}
                    </p>
                  )}
                  {v.outcome && (
                    <p className="text-xs text-primary/80">{v.outcome}</p>
                  )}
                  <p className="text-xs font-medium text-foreground">
                    {v.authorName ? v.authorName : "Anonymous"}
                    {v.authorRole ? `, ${v.authorRole}` : ""}
                    {v.relationship ? ` · ${v.relationship}` : ""}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Current ask ───────────────────────────────────────── */}
        {project.currentAsk && (
          <div className="rounded-3xl border border-glass-border bg-glass-fill p-6 backdrop-blur-surface">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-pen-text-tertiary">
                  Current ask
                </p>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  {project.currentAsk}
                </p>
              </div>
              {contactLink ? (
                <a
                  href={contactLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-fit shrink-0 items-center rounded-full bg-foreground px-5 text-[13px] font-semibold text-background transition-colors hover:bg-foreground/90"
                >
                  Respond
                </a>
              ) : null}
            </div>
          </div>
        )}

        {/* ── Footer ────────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href={`/b/${handle}`}
            className="text-xs text-foreground-secondary/60 hover:text-primary transition-colors"
          >
            ← Full profile
          </Link>
          <p className="text-xs text-foreground-secondary/60">
            Built on{" "}
            <Link
              href="/"
              className="text-foreground-secondary/60 hover:text-primary transition-colors"
            >
              Buffalo Projects
            </Link>{" "}
            · Create your own project-backed profile
          </p>
        </div>
      </div>
    </>
  );
}
