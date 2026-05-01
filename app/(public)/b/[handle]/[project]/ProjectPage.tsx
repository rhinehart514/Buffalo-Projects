import Link from "next/link";

import { ShareButton } from "../ShareButton";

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

function ArtifactBadge({ project }: { project: Project }) {
  const hasGitHub = !!project.githubRepoUrl;
  const hasUrl = !!project.projectUrl;

  if (!hasGitHub && !hasUrl) {
    return null;
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {hasGitHub && (
        <a
          href={project.githubRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-glass-border bg-glass-fill px-3 py-1 text-xs text-foreground-secondary hover:text-foreground hover:border-glass-border-hover transition-colors"
        >
          <span className="font-mono text-[10px]">GH</span>
          GitHub
        </a>
      )}
      {hasUrl && (
        <a
          href={project.projectUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs text-primary/70 hover:text-primary hover:border-primary/30 transition-colors"
        >
          Try it ↗
        </a>
      )}
    </div>
  );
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
    statements.push("Connected implementation activity to the proof record.");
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

export function ProjectPage({
  builder,
  project,
  vouches,
  workEntries,
  handle,
  gitHubActivity,
}: Props) {
  const hasMetric = !!(project.metricLabel && project.metricValue);
  const hasGitHubActivity =
    gitHubActivity &&
    (gitHubActivity.commits.length > 0 || gitHubActivity.releases.length > 0);
  const proofStatements = defaultProofStatements({
    project,
    workEntries,
    vouches,
  });

  return (
    <>
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[500px] overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-[100px] h-[500px] w-[500px] -translate-x-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(59,130,246,0.08) 0%, transparent 60%)",
            opacity: 0.5,
          }}
        />
      </div>

      <div className="relative mx-auto px-6 md:px-8 py-20 md:py-28 max-w-[860px] space-y-12">
        {/* ── Back link ──────────────────────────────────────────── */}
        <Link
          href={`/b/${handle}`}
          className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary hover:text-foreground transition-colors"
        >
          ← {builder.name}
        </Link>

        {/* ── Project hero ──────────────────────────────────────── */}
        <div className="space-y-5">
          {/* Cover / preview */}
          {project.coverImageUrl && !project.projectUrl && (
            <div className="rounded-[20px] overflow-hidden border border-glass-border aspect-video">
              <img
                src={project.coverImageUrl}
                alt={project.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          {project.projectUrl && (
            <div
              className="rounded-[20px] overflow-hidden border border-glass-border aspect-video relative"
              style={{
                background: "rgba(255,255,255,0.024)",
                backdropFilter: "blur(56px)",
              }}
            >
              <iframe
                src={project.projectUrl}
                title={`${project.title} preview`}
                className="w-full h-full border-0 pointer-events-none"
                sandbox="allow-scripts allow-same-origin"
                loading="lazy"
                tabIndex={-1}
                aria-hidden="true"
              />
              <div className="absolute inset-0" aria-hidden="true" />
            </div>
          )}

          {/* Title + description */}
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold text-foreground">
              {project.title}
            </h1>
            {project.description && (
              <p className="text-sm text-foreground-secondary leading-relaxed max-w-prose">
                {project.description}
              </p>
            )}
          </div>

          {/* Tech stack / language badge */}
          {(gitHubActivity?.language ||
            project.stage ||
            project.category ||
            project.builderRole) && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-foreground-secondary"
                style={{
                  background: "rgba(255,255,255,0.024)",
                  borderColor: "rgba(255,255,255,0.063)",
                }}
              >
                {gitHubActivity?.language ??
                  project.stage ??
                  project.category ??
                  project.builderRole}
              </span>
              {[project.stage, project.category, project.builderRole]
                .filter(Boolean)
                .map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-foreground-secondary"
                    style={{
                      background: "rgba(255,255,255,0.024)",
                      borderColor: "rgba(255,255,255,0.063)",
                    }}
                  >
                    {label}
                  </span>
                ))}
            </div>
          )}

          {/* Artifact badges */}
          <ArtifactBadge project={project} />

          {/* Share */}
          <ShareButton />
        </div>

        {/* ── What this proves ─────────────────────────────────── */}
        {proofStatements.length > 0 && (
          <div className="space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              What this proves
            </p>
            <div className="grid gap-2">
              {proofStatements.map((statement) => (
                <div
                  key={statement}
                  className="rounded-[14px] border px-4 py-3 text-sm text-foreground/85"
                  style={{
                    background: "rgba(255,255,255,0.02)",
                    borderColor: "rgba(255,255,255,0.063)",
                  }}
                >
                  {statement}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Skill evidence map ───────────────────────────────── */}
        {((project.primarySkills?.length ?? 0) > 0 ||
          (project.skillEvidence?.length ?? 0) > 0) && (
          <div className="space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              Skills demonstrated
            </p>
            <div className="grid gap-2">
              {(project.skillEvidence?.length
                ? project.skillEvidence
                : (project.primarySkills ?? []).map((skill) => ({
                    skill,
                    evidence: "Linked to this project proof page.",
                  }))
              ).map((item) => (
                <div
                  key={`${item.skill}-${item.evidence}`}
                  className="rounded-[14px] border px-4 py-3"
                  style={{
                    background: "rgba(255,255,255,0.02)",
                    borderColor: "rgba(255,255,255,0.063)",
                  }}
                >
                  <p className="text-sm font-medium text-foreground/90">
                    {item.skill}
                  </p>
                  <p className="mt-1 text-xs text-foreground-secondary">
                    {item.evidence}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Metric ────────────────────────────────────────────── */}
        {hasMetric && (
          <div
            className="rounded-[20px] border p-6"
            style={{
              background: "rgba(59,130,246,0.04)",
              borderColor: "rgba(59,130,246,0.094)",
              boxShadow:
                "0 8px 40px rgba(59,130,246,0.05), inset 0 1px 0 rgba(59,130,246,0.06)",
            }}
          >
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
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              GitHub Activity
            </p>
            <div
              className="rounded-[14px] border divide-y"
              style={{
                background: "rgba(255,255,255,0.02)",
                borderColor: "rgba(255,255,255,0.063)",
              }}
            >
              {/* Show releases first, then commits */}
              {gitHubActivity.releases.slice(0, 3).map((release) => (
                <div
                  key={`${release.repo}-${release.tag}`}
                  className="flex items-start gap-3 px-4 py-3"
                >
                  <span className="mt-0.5 shrink-0 rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[9px] font-mono text-primary">
                    tag
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground/80 truncate">
                      <span className="font-medium">{release.tag}</span>
                      {release.name && release.name !== release.tag && (
                        <span className="text-foreground/40">
                          {" "}
                          &mdash; {release.name}
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-foreground-secondary/60">
                      {formatGitHubDate(release.date)}
                    </p>
                  </div>
                </div>
              ))}
              {gitHubActivity.commits.slice(0, 5).map((commit) => (
                <div
                  key={commit.sha}
                  className="flex items-start gap-3 px-4 py-3"
                >
                  <span className="mt-0.5 text-[10px] text-foreground/30 font-mono shrink-0 w-5">
                    C
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground/70 truncate">
                      {builder.githubUsername ? (
                        <a
                          href={`https://github.com/${builder.githubUsername}/${commit.repo}/commit/${commit.sha}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-foreground transition-colors no-underline"
                        >
                          {commit.message}
                        </a>
                      ) : (
                        commit.message
                      )}
                    </p>
                    <p className="text-[10px] text-foreground-secondary/60">
                      {formatGitHubDate(commit.date)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Work log timeline ─────────────────────────────────── */}
        {workEntries.length > 0 && (
          <div className="space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              Work Log
            </p>
            <div className="space-y-2">
              {workEntries.map((entry) => {
                const d =
                  entry.occurredAt instanceof Date
                    ? entry.occurredAt
                    : new Date(entry.occurredAt);
                return (
                  <div
                    key={entry.id}
                    className="flex items-start gap-3 rounded-[14px] border px-4 py-3"
                    style={{
                      background: "rgba(255,255,255,0.02)",
                      borderColor: "rgba(255,255,255,0.032)",
                    }}
                  >
                    {/* Source badge */}
                    <span
                      className="mt-0.5 shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wide text-foreground-secondary"
                      style={{ borderColor: "rgba(255,255,255,0.063)" }}
                    >
                      {sourceIcon(entry)}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm text-foreground/80 truncate">
                        {entry.title}
                      </p>
                      {entry.annotation && (
                        <p className="text-xs text-foreground-secondary">
                          {entry.annotation}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right space-y-0.5">
                      <p className="text-[10px] text-foreground-secondary">
                        {formatRelativeDate(d)}
                      </p>
                      <p className="text-[9px] font-mono uppercase tracking-wide text-foreground-secondary/60">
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
        {vouches.length > 0 && (
          <div className="space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              Vouches
            </p>
            <div className="space-y-3">
              {vouches.map((v) => (
                <div
                  key={v.id}
                  className="rounded-[14px] border px-4 py-3 space-y-1.5"
                  style={{
                    background: "rgba(255,255,255,0.024)",
                    borderColor: "rgba(255,255,255,0.063)",
                    backdropFilter: "blur(56px)",
                  }}
                >
                  {v.text && (
                    <p className="text-sm italic text-foreground-secondary">
                      &ldquo;{v.text}&rdquo;
                    </p>
                  )}
                  {v.contribution && (
                    <p className="text-xs text-foreground/60">
                      {v.contribution}
                    </p>
                  )}
                  {v.outcome && (
                    <p className="text-xs text-primary/70">{v.outcome}</p>
                  )}
                  <p className="text-xs text-foreground-secondary">
                    &mdash; {v.authorName ? v.authorName : "Anonymous"}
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
          <div
            className="rounded-[20px] border p-6"
            style={{
              background: "rgba(255,255,255,0.024)",
              borderColor: "rgba(255,255,255,0.063)",
              backdropFilter: "blur(56px)",
            }}
          >
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              Current ask
            </p>
            <p className="mt-2 text-sm text-foreground/85">
              {project.currentAsk}
            </p>
          </div>
        )}

        {/* ── Footer ────────────────────────────────────────────── */}
        <div className="pt-6 flex items-center justify-between">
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
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
