import Link from "next/link";

import { ShareButton } from "../ShareButton";

import { ClickableArtifactLinks } from "./ClickableArtifactLinks";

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
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C8599]">
          {label}
        </p>
        <h2 className="mt-2 text-[22px] font-semibold text-[#F4F7FB]">
          {title}
        </h2>
        {detail ? (
          <p className="mt-2 max-w-[640px] text-[13px] leading-5 text-[#9AA3B5]">
            {detail}
          </p>
        ) : null}
      </div>
      {count ? (
        <span className="rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-1 text-[12px] text-[#9AA3B5]">
          {count}
        </span>
      ) : null}
    </div>
  );
}

function ProofStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[18px] border border-white/[0.07] bg-white/[0.035] px-4 py-3">
      <p className="text-[24px] font-semibold leading-none text-[#F4F7FB]">
        {value}
      </p>
      <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-[#7C8599]">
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
  const evidenceStats = [
    { value: proofStatements.length.toString(), label: "Proof claims" },
    { value: workEntries.length.toString(), label: "Work entries" },
    {
      value: (gitHubActivity
        ? gitHubActivity.commits.length + gitHubActivity.releases.length
        : 0
      ).toString(),
      label: "GitHub events",
    },
    { value: projectVouches.length.toString(), label: "Vouches" },
  ];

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

      <div className="relative mx-auto max-w-[1120px] space-y-12 px-5 py-16 sm:px-6 md:px-8 md:py-24">
        {/* ── Back link ──────────────────────────────────────────── */}
        <Link
          href={`/b/${handle}`}
          className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary hover:text-foreground transition-colors"
        >
          ← {builder.name}
        </Link>

        {/* ── Project hero ──────────────────────────────────────── */}
        <section className="overflow-hidden rounded-[30px] border border-white/[0.09] bg-white/[0.045] shadow-[0_32px_120px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-[64px]">
          {/* Cover / preview */}
          <div
            className={`grid gap-0 ${
              hasPreview
                ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]"
                : ""
            }`}
          >
            {hasPreview && (
              <div className="border-b border-white/[0.06] bg-[#05070B] lg:border-b-0 lg:border-r">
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
                  <div
                    className="relative aspect-video h-full min-h-[260px] overflow-hidden lg:aspect-auto"
                    style={{
                      background: "rgba(255,255,255,0.024)",
                      backdropFilter: "blur(56px)",
                    }}
                  >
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
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-1 text-xs text-[#AAB3C4]"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              )}

              <div>
                <h1 className="text-[32px] font-semibold leading-[1.05] text-[#F4F7FB] sm:text-[44px]">
                  {project.title}
                </h1>
                {project.description && (
                  <p className="mt-4 max-w-prose text-[15px] leading-7 text-[#AAB3C4]">
                    {project.description}
                  </p>
                )}
              </div>

              <ClickableArtifactLinks
                githubRepoUrl={project.githubRepoUrl}
                projectUrl={project.projectUrl}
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
                    className="inline-flex h-10 w-fit items-center rounded-full border border-white/[0.1] bg-white/[0.045] px-5 text-[13px] font-medium text-[#DDE5F2] transition-colors hover:bg-white/[0.075]"
                  >
                    {contactLink.label}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* ── What this proves ─────────────────────────────────── */}
        {proofStatements.length > 0 && (
          <div className="space-y-4">
            <SectionHeader
              label="What this proves"
              title="Claims backed by artifacts."
              detail="The statements below summarize why this project matters and where the evidence comes from."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {proofStatements.map((statement) => (
                <div
                  key={statement}
                  className="rounded-[20px] border px-4 py-4 text-sm leading-6 text-[#DDE5F2]"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    borderColor: "rgba(255,255,255,0.073)",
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
                  className="rounded-[18px] border px-4 py-4"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    borderColor: "rgba(255,255,255,0.073)",
                  }}
                >
                  <p className="text-sm font-medium text-[#F4F7FB]">
                    {item.skill}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-[#9AA3B5]">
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
            className="rounded-[24px] border p-6"
            style={{
              background: "rgba(59,130,246,0.04)",
              borderColor: "rgba(59,130,246,0.094)",
              boxShadow:
                "0 8px 40px rgba(59,130,246,0.05), inset 0 1px 0 rgba(59,130,246,0.06)",
            }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C8599]">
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
            <div
              className="overflow-hidden rounded-[20px] border divide-y"
              style={{
                background: "rgba(255,255,255,0.03)",
                borderColor: "rgba(255,255,255,0.073)",
              }}
            >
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
                      <p className="truncate text-sm text-[#DDE5F2]">
                        <span className="font-medium">{item.tag}</span>
                        {item.name && item.name !== item.tag ? (
                          <span className="text-[#7C8599]"> / {item.name}</span>
                        ) : null}
                      </p>
                      <p className="text-[10px] text-[#7C8599]">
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
                      <p className="truncate text-sm text-[#AAB3C4]">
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
                      <p className="text-[10px] text-[#7C8599]">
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
                    className="relative flex flex-col gap-3 rounded-[20px] border px-4 py-3.5 sm:flex-row sm:items-start"
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      borderColor: "rgba(255,255,255,0.073)",
                    }}
                  >
                    <span className="absolute -left-[21px] top-5 h-2.5 w-2.5 rounded-full border border-[#93C5FD]/50 bg-[#3B82F6] shadow-[0_0_0_5px_rgba(59,130,246,0.1)] sm:-left-[25px]" />
                    {/* Source badge */}
                    <span
                      className="w-fit shrink-0 rounded-full border px-2 py-1 text-[9px] font-mono uppercase tracking-wide text-foreground-secondary"
                      style={{ borderColor: "rgba(255,255,255,0.063)" }}
                    >
                      {sourceIcon(entry)}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm text-[#DDE5F2]">{entry.title}</p>
                      {entry.annotation && (
                        <p className="text-xs leading-5 text-[#9AA3B5]">
                          {entry.annotation}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 space-y-0.5 text-left sm:text-right">
                      <p className="text-[10px] text-[#9AA3B5]">
                        {formatRelativeDate(d)}
                      </p>
                      <p className="text-[9px] font-mono uppercase tracking-wide text-[#646D7E]">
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
                  className="rounded-[20px] border px-5 py-4 space-y-2"
                  style={{
                    background: "rgba(255,255,255,0.035)",
                    borderColor: "rgba(255,255,255,0.08)",
                    backdropFilter: "blur(56px)",
                  }}
                >
                  {v.text && (
                    <p className="text-[15px] leading-7 text-[#DDE5F2]">
                      &ldquo;{v.text}&rdquo;
                    </p>
                  )}
                  {v.contribution && (
                    <p className="text-xs text-[#9AA3B5]">{v.contribution}</p>
                  )}
                  {v.outcome && (
                    <p className="text-xs text-primary/80">{v.outcome}</p>
                  )}
                  <p className="text-xs font-medium text-[#F4F7FB]">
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
          <div
            className="rounded-[26px] border p-6"
            style={{
              background: "rgba(255,255,255,0.035)",
              borderColor: "rgba(255,255,255,0.08)",
              backdropFilter: "blur(56px)",
            }}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C8599]">
                  Current ask
                </p>
                <p className="mt-2 text-sm leading-6 text-[#DDE5F2]">
                  {project.currentAsk}
                </p>
              </div>
              {contactLink ? (
                <a
                  href={contactLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-fit shrink-0 items-center rounded-full bg-[#F4F7FB] px-5 text-[13px] font-semibold text-[#07090D] transition-colors hover:bg-white"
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
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
