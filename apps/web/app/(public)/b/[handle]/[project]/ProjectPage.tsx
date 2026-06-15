import { Bot, Github, PenLine, Terminal } from "lucide-react";
import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import { AgentBrief } from "./components/AgentBriefCard";
import { ProjectFooter } from "./components/ProjectFooter";
import { toEntryDate } from "./components/workEntryHelpers";

import { Reveal, RevealItem } from "@/components/motion/Reveal";
import type { PublicProofVisibility } from "@/components/ui-next";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import type {
  Builder,
  GitHubStats,
  Project,
  Vouch,
  WorkEntry,
} from "@/types/domain";

function publicProofVisibility(project: Project): PublicProofVisibility {
  if (project.privacy === "public") {
    return "public";
  }
  if (project.privacy === "link") {
    return "link-only";
  }
  return "private";
}

interface GitHubActivity {
  commits: GitHubStats["recentCommits"];
  releases: GitHubStats["releases"];
  language: string | null;
}

interface Props {
  builder: Builder;
  project: Project;
  vouches: Vouch[];
  workEntries: WorkEntry[];
  handle: string;
  builderHref: string | null;
  projectPageUrl: string;
  gitHubActivity?: GitHubActivity | null;
}

const VISIBILITY_LABEL: Record<string, string> = {
  public: "Public",
  "link-only": "Link-only",
  private: "Private",
};

// ── One continuous-panel section. Hairline divider, never a nested card. ──
function PanelSection({
  label,
  count,
  action,
  children,
}: {
  label: string;
  count?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border pt-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="eyebrow-strong">{label}</p>
        {count ? (
          <span className="text-[11px] text-foreground-tertiary">{count}</span>
        ) : null}
        {action}
      </div>
      {children}
    </section>
  );
}

// ── Evidence link — Mono, machine-readable. Matches the tend-mode idiom. ──
function EvidenceLink({
  href,
  label,
  live,
}: {
  href: string;
  label: string;
  live?: boolean;
}) {
  const display = href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <a
      href={href.startsWith("http") ? href : `https://${href}`}
      target="_blank"
      rel="noopener noreferrer"
      className="focus-ring inline-flex items-center gap-1.5 rounded-card border border-border px-2.5 py-1.5 font-mono text-[12px] text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
    >
      <span
        className={`size-1.5 rounded-full ${live ? "bg-success" : "bg-foreground-tertiary"}`}
        aria-hidden
      />
      <span className="font-semibold text-foreground">{label}</span>
      <span className="max-w-[220px] truncate text-foreground/40">
        {display}
      </span>
    </a>
  );
}

function sourceGlyph(source: WorkEntry["source"]) {
  switch (source) {
    case "github_commit":
    case "github_release":
    case "github_pr":
    case "github_issue":
      return <Github size={12} strokeWidth={1.6} aria-hidden />;
    case "agent":
      return (
        <Bot size={12} strokeWidth={1.6} className="text-success" aria-hidden />
      );
    case "cli":
      return <Terminal size={12} strokeWidth={1.6} aria-hidden />;
    default:
      return <PenLine size={12} strokeWidth={1.6} aria-hidden />;
  }
}

function sourceLabel(source: WorkEntry["source"]): string {
  switch (source) {
    case "github_commit":
    case "github_release":
    case "github_pr":
    case "github_issue":
      return "GitHub";
    case "agent":
      return "Agent";
    case "cli":
      return "CLI";
    case "mcp":
      return "MCP";
    case "rss":
      return "RSS";
    case "webhook":
      return "Webhook";
    case "calendar":
      return "Calendar";
    case "linear":
      return "Linear";
    default:
      return "By hand";
  }
}

function formatEntryDate(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatGitHubDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * ProjectPage — the public, read-mode expanded project detail.
 *
 * Per REDESIGN-VISUAL "Expanded project detail" + the calm register: ONE
 * continuous panel, hairline dividers NOT nested cards. It mirrors the
 * authed `ProjectDetailPanel` (tend mode) but read-only:
 *   identity (live dot bound to projectUrlStatus, title, one facts line) →
 *   description → For-AI affordance → chosen framing → evidence links (Mono) →
 *   work signals → per-project work-log (actor + source; agent = Bot glyph) →
 *   GitHub activity → witnessed work (vouches, only if present).
 *
 * No filler: every section gates on real content. A sparse project renders a
 * smaller, honest page. Blue is rationed to truth (the live dot, the agent
 * Bot glyph). Geist Mono only for machine data (evidence URLs, SHAs).
 */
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
    (vouch) =>
      vouch.authorName && (!vouch.projectId || vouch.projectId === project.id),
  );
  const visibility = publicProofVisibility(project);
  const live = project.projectUrlStatus === "live";

  // Only the builder's own statements appear — generated stand-ins read as
  // filler to the reviewer the page exists for. No statements = no section.
  const proofStatements = project.proofStatements?.length
    ? project.proofStatements
    : [];

  // Evidence: live URL + repo (project + bound) + sanitized custom URLs.
  const customUrls = sanitizeEvidenceUrls(project.evidenceBindings?.customUrls);
  const evidence: Array<{ label: string; href: string; live?: boolean }> = [];
  if (project.projectUrl) {
    evidence.push({ label: "Live", href: project.projectUrl, live });
  }
  if (project.githubRepoUrl) {
    evidence.push({ label: "Repo", href: project.githubRepoUrl });
  }
  if (
    project.evidenceBindings?.githubRepo &&
    !project.githubRepoUrl?.includes(project.evidenceBindings.githubRepo)
  ) {
    evidence.push({
      label: "Repo",
      href: `https://github.com/${project.evidenceBindings.githubRepo}`,
    });
  }
  for (const url of customUrls) {
    evidence.push({ label: "Source", href: url });
  }

  // Chosen framing — a quiet "use elsewhere" utility, never the headline.
  const framing =
    project.applicationAssets?.resumeBullet ??
    project.applicationAssets?.internshipParagraph ??
    project.applicationAssets?.grantSummary ??
    null;

  const sortedWorkEntries = [...workEntries].sort(
    (a, b) => toEntryDate(b).getTime() - toEntryDate(a).getTime(),
  );

  const githubItems = gitHubActivity
    ? [
        ...gitHubActivity.releases.map((r) => ({
          type: "release" as const,
          label: r.name || r.tag,
          repo: r.repo,
          date: r.date,
        })),
        ...gitHubActivity.commits.map((c) => ({
          type: "commit" as const,
          label: c.message,
          repo: c.repo,
          date: c.date,
          sha: c.sha,
        })),
      ]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 6)
    : [];

  const hasFraming = Boolean(framing);
  const hasEvidence = evidence.length > 0;
  const hasSignals = proofStatements.length > 0;
  const hasWorkLog = sortedWorkEntries.length > 0;
  const hasGitHub = githubItems.length > 0;
  const hasVouches = projectVouches.length > 0;

  // The single "at a glance" facts line — the only place counts live. Built
  // from what actually exists; nothing renders if the project is bare.
  const glance = [
    hasSignals
      ? `${proofStatements.length} work signal${proofStatements.length === 1 ? "" : "s"}`
      : null,
    hasWorkLog
      ? `${sortedWorkEntries.length} work ${sortedWorkEntries.length === 1 ? "entry" : "entries"}`
      : null,
    customUrls.length > 0
      ? `${customUrls.length} source link${customUrls.length === 1 ? "" : "s"}`
      : null,
    hasVouches
      ? `${projectVouches.length} vouch${projectVouches.length === 1 ? "" : "es"}`
      : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <div className="relative mx-auto flex max-w-[1000px] flex-col px-6 pb-20 pt-6 sm:px-8 sm:pb-28 sm:pt-8">
      {/* ── Back to the builder's record ─────────────────────────── */}
      {builderHref ? (
        <Link
          href={builderHref}
          className="focus-ring inline-flex w-fit items-center gap-1.5 rounded-sm text-xs text-foreground-secondary transition-colors hover:text-foreground"
        >
          ← {builder.name}
        </Link>
      ) : (
        <p className="text-xs text-foreground-secondary">{builder.name}</p>
      )}

      {/* ── Identity ─────────────────────────────────────────────── */}
      <header
        className="mt-8"
        style={{ viewTransitionName: `vt-project-${project.id}` }}
      >
        <div className="flex items-center gap-2.5">
          {live ? (
            <span
              className="size-2 shrink-0 rounded-full bg-success"
              aria-hidden
            />
          ) : null}
          <h1 className="text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
            {project.title}
          </h1>
        </div>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-foreground-secondary">
          {live ? (
            <span className="font-medium uppercase tracking-[0.12em] text-success">
              Live
            </span>
          ) : null}
          <span>{VISIBILITY_LABEL[visibility]}</span>
          {project.currentAsk ? (
            <>
              <span className="text-foreground-tertiary">·</span>
              <span>Asking: {project.currentAsk}</span>
            </>
          ) : null}
        </p>
        {project.description ? (
          <p className="mt-5 max-w-[68ch] text-[15px] leading-7 text-foreground-secondary">
            {project.description}
          </p>
        ) : null}
        {glance.length > 0 ? (
          <p className="mt-5 text-[12px] text-foreground-tertiary">
            {glance.join("  ·  ")}
          </p>
        ) : null}
      </header>

      {/* REVEAL: the body resolves into place on arrival — each section settles
          in, staggered, decelerating to rest (GESTURES.reveal). The <header>
          above is deliberately OUTSIDE this: it carries vt-project-{id} and the
          browser drives its morph from the record card; framer must not also
          animate it (double-morph jitter). Reduced motion → present at once. */}
      <Reveal className="mt-8 flex flex-col gap-6">
        {/* ── For AI evaluators — the agent-readable affordance ──── */}
        <RevealItem>
          <AgentBrief
            builder={builder}
            project={project}
            vouches={projectVouches}
            workEntries={sortedWorkEntries}
            projectPageUrl={projectPageUrl}
          />
        </RevealItem>

        {/* ── Chosen framing — quiet "use elsewhere" utility ─────── */}
        {hasFraming ? (
          <RevealItem>
            <PanelSection label="Use elsewhere">
              <p className="max-w-[68ch] text-[13px] leading-6 text-foreground-secondary">
                {framing}
              </p>
            </PanelSection>
          </RevealItem>
        ) : null}

        {/* ── Evidence — Mono links, sanitized ───────────────────── */}
        {hasEvidence ? (
          <RevealItem>
            <PanelSection label="Evidence">
              <div className="flex flex-wrap gap-2">
                {evidence.map((item, i) => (
                  <EvidenceLink key={`${item.href}-${i}`} {...item} />
                ))}
              </div>
            </PanelSection>
          </RevealItem>
        ) : null}

        {/* ── Work signals — the builder's own statements ────────── */}
        {hasSignals ? (
          <RevealItem>
            <PanelSection label="Work signals">
              <ul className="flex flex-col gap-2">
                {proofStatements.map((statement) => (
                  <li
                    key={statement}
                    className="flex gap-2.5 text-[14px] leading-6 text-foreground"
                  >
                    <span
                      className="mt-2.5 size-1 shrink-0 rounded-full bg-foreground-tertiary"
                      aria-hidden
                    />
                    <span className="max-w-[68ch]">{statement}</span>
                  </li>
                ))}
              </ul>
            </PanelSection>
          </RevealItem>
        ) : null}

        {/* ── Per-project work log — actor + source; agent = Bot ─── */}
        {hasWorkLog ? (
          <RevealItem>
            <PanelSection
              label="Work log"
              count={`${sortedWorkEntries.length} update${sortedWorkEntries.length === 1 ? "" : "s"}`}
            >
              {/* Each entry resolves in on its own, staggered, as the log
                  scrolls into view — public = calm, no blue presence. */}
              <Reveal
                whileInView
                className="flex flex-col divide-y divide-border/60"
              >
                {sortedWorkEntries.map((entry) => (
                  <RevealItem
                    key={entry.id}
                    className="flex items-start gap-3 py-2.5"
                  >
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
                      {sourceGlyph(entry.source)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] leading-5 text-foreground">
                        {entry.title}
                      </span>
                      {entry.annotation ? (
                        <span className="mt-0.5 block text-[12px] leading-5 text-foreground-secondary">
                          {entry.annotation}
                        </span>
                      ) : null}
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-foreground-tertiary">
                        <span>{formatEntryDate(toEntryDate(entry))}</span>
                        <span className="opacity-70">
                          {sourceLabel(entry.source)}
                        </span>
                      </span>
                    </span>
                  </RevealItem>
                ))}
              </Reveal>
            </PanelSection>
          </RevealItem>
        ) : null}

        {/* ── GitHub activity — quiet, only if connected ─────────── */}
        {hasGitHub ? (
          <RevealItem>
            <PanelSection label="Recent GitHub activity">
              <ul className="flex flex-col divide-y divide-border/60">
                {githubItems.map((item, i) => (
                  <li
                    key={`${item.type}-${i}`}
                    className="flex items-start gap-3 py-2.5"
                  >
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
                      <Github size={12} strokeWidth={1.6} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] leading-5 text-foreground">
                        {item.label}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-foreground-tertiary">
                        <span>{formatGitHubDate(item.date)}</span>
                        <span className="font-mono opacity-70">
                          {item.type === "release" ? "release" : "commit"}
                          {"sha" in item && item.sha
                            ? ` ${item.sha.slice(0, 7)}`
                            : ""}
                        </span>
                        <span className="font-mono opacity-70">
                          {item.repo}
                        </span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </PanelSection>
          </RevealItem>
        ) : null}

        {/* ── Witnessed work — vouches, only if present ──────────── */}
        {hasVouches ? (
          <RevealItem>
            <PanelSection
              label="Witnessed"
              count={`${projectVouches.length} vouch${projectVouches.length === 1 ? "" : "es"}`}
            >
              <ul className="flex flex-col gap-4">
                {projectVouches.map((v) => (
                  <li key={v.id} className="text-[14px] leading-7">
                    {v.text ? (
                      <p className="max-w-[68ch] text-foreground">
                        &ldquo;{v.text}&rdquo;
                      </p>
                    ) : null}
                    {v.contribution ? (
                      <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                        {v.contribution}
                      </p>
                    ) : null}
                    <p className="mt-1.5 text-[12px] font-medium text-foreground">
                      {v.authorName}
                      {v.authorRole ? (
                        <span className="font-normal text-foreground-secondary">
                          {" "}
                          / {v.authorRole}
                        </span>
                      ) : null}
                      {v.relationship ? (
                        <span className="font-normal text-foreground-tertiary">
                          {" "}
                          · {v.relationship}
                        </span>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ul>
            </PanelSection>
          </RevealItem>
        ) : null}
      </Reveal>

      <ProjectFooter handle={handle} builderHref={builderHref} />
    </div>
  );
}
