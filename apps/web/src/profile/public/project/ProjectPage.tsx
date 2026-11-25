import Link from "next/link";
import type { ReactNode } from "react";

import type {
  PublicBuilderClient,
  PublicGitHubActivity,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import { Bot, Github, PenLine, Terminal } from "@/icons";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { ProjectFooter } from "@/profile/public/project/components/ProjectFooter";
import { toEntryDate } from "@/profile/public/project/components/workEntryHelpers";
import type { PublicAsk } from "@/projectAsks/core";
import { dayWords } from "@/projectAsks/ui/askWords";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

type PublicProofVisibility = "public" | "link-only" | "private";

function publicProofVisibility(
  project: PublicProjectClient,
): PublicProofVisibility {
  if (project.privacy === "public") {
    return "public";
  }
  if (project.privacy === "link") {
    return "link-only";
  }
  return "private";
}

interface Props {
  builder: PublicBuilderClient;
  credits?: readonly PublicEngagementCredit[];
  project: PublicProjectClient;
  vouches: readonly PublicVouchClient[];
  workEntries: readonly PublicWorkEntryClient[];
  handle: string;
  builderHref: string | null;
  gitHubActivity?: PublicGitHubActivity | null;
}

const VISIBILITY_LABEL: Record<string, string> = {
  public: "Public",
  "link-only": "Link-only",
  private: "Private",
};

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
      className="focus-ring inline-flex items-center gap-1.5 rounded-card border border-border px-2.5 py-1.5 font-sans text-[12px] text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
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

/** How an ask stands, in the words a visitor reads under it. */
function askStanding(ask: PublicAsk): string {
  if (ask.status === "open") {
    return `Open until ${dayWords(ask.expiresOn)}`;
  }
  return ask.status === "resolved"
    ? "Resolved"
    : `Expired ${dayWords(ask.expiresOn)}. No longer taking replies.`;
}

/**
 * What the owner said this project needs or offers, in their words and as
 * they approved them. An ask that ended stays, saying how it ended.
 */
function AskList({ asks }: { asks: readonly PublicAsk[] }) {
  const ordered = [...asks].sort(
    (a, b) =>
      Number(b.status === "open") - Number(a.status === "open") ||
      a.expiresOn.localeCompare(b.expiresOn),
  );
  return (
    <ul className="flex flex-col gap-5">
      {ordered.map((ask) => (
        <li key={ask.id} className="flex flex-col gap-1.5">
          <p className="text-[15px] font-medium text-foreground">
            <span className="mr-2 text-[12px] font-normal text-foreground-tertiary">
              {ask.kind === "need" ? "Needs" : "Offers"}
            </span>
            <Link
              href={`/asks/${ask.id}`}
              className="focus-ring rounded-sm hover:underline"
            >
              {ask.title}
            </Link>
          </p>
          <p className="max-w-[68ch] whitespace-pre-line text-sm leading-6 text-foreground-secondary">
            {ask.text}
          </p>
          {ask.reach ? (
            <p className="text-[12px] text-foreground-tertiary">
              For {ask.reach}
            </p>
          ) : null}
          <p
            className={`text-[12px] ${ask.status === "open" ? "font-medium text-success" : "text-foreground-tertiary"}`}
          >
            {askStanding(ask)}
          </p>
          {ask.resolution ? (
            <p className="text-[12px] text-foreground-secondary">
              How it ended: {ask.resolution}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function sourceGlyph(source: PublicWorkEntryClient["source"]) {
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

function sourceLabel(source: PublicWorkEntryClient["source"]): string {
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
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  });
}

function formatGitHubDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  });
}

/**
 * Public Project detail. Sections require real content, organization credits
 * require both parties' consent, and source links retain their provenance.
 */
export function ProjectPage({
  builder,
  credits = [],
  project,
  vouches,
  workEntries,
  handle,
  builderHref,
  gitHubActivity,
}: Props) {
  // A vouch with no project belongs to the person's page, not to each project.
  const projectVouches = vouches.filter(
    (vouch) => vouch.authorName && vouch.projectId === project.id,
  );
  const visibility = publicProofVisibility(project);
  const live = project.projectUrlStatus === "live";

  // Only the builder's own statements appear — generated stand-ins read as
  // filler to the reviewer the page exists for. No statements = no section.
  const proofStatements = project.proofStatements?.length
    ? project.proofStatements
    : [];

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

      <div className="mt-8 flex flex-col gap-6">
        {project.asks && project.asks.length > 0 ? (
          <div>
            <PanelSection label="Asks">
              <AskList asks={project.asks} />
            </PanelSection>
          </div>
        ) : null}

        {/* ── Evidence — Mono links, sanitized ───────────────────── */}
        {hasEvidence ? (
          <div>
            <PanelSection label="Evidence">
              <div className="flex flex-wrap gap-2">
                {evidence.map((item, i) => (
                  <EvidenceLink key={`${item.href}-${i}`} {...item} />
                ))}
              </div>
            </PanelSection>
          </div>
        ) : null}

        {/* ── Worked with — credit both sides agreed to show ──────── */}
        {credits.length > 0 ? (
          <div>
            <PanelSection label="Worked with">
              <ul className="flex flex-col gap-2 text-sm">
                {credits.map((credit) => (
                  <li key={credit.id}>
                    {credit.label}{" "}
                    {credit.party.path ? (
                      <Link
                        href={credit.party.path}
                        className="underline underline-offset-2"
                      >
                        {credit.party.name}
                      </Link>
                    ) : (
                      credit.party.name
                    )}
                  </li>
                ))}
              </ul>
            </PanelSection>
          </div>
        ) : null}

        {/* ── Work signals — the builder's own statements ────────── */}
        {hasSignals ? (
          <div>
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
          </div>
        ) : null}

        {/* ── Per-project work log — actor + source; agent = Bot ─── */}
        {hasWorkLog ? (
          <div>
            <PanelSection
              label="Work log"
              count={`${sortedWorkEntries.length} update${sortedWorkEntries.length === 1 ? "" : "s"}`}
            >
              <div className="flex flex-col divide-y divide-border/60">
                {sortedWorkEntries.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3 py-2.5">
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
                  </div>
                ))}
              </div>
            </PanelSection>
          </div>
        ) : null}

        {/* ── GitHub activity — quiet, only if connected ─────────── */}
        {hasGitHub ? (
          <div>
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
                        <span className="font-sans opacity-70">
                          {item.type === "release" ? "release" : "commit"}
                          {"sha" in item && item.sha
                            ? ` ${item.sha.slice(0, 7)}`
                            : ""}
                        </span>
                        <span className="font-sans opacity-70">
                          {item.repo}
                        </span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </PanelSection>
          </div>
        ) : null}

        {/* ── Witnessed work — vouches, only if present ──────────── */}
        {hasVouches ? (
          <div>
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
                      <span className="font-normal text-foreground-tertiary">
                        {" "}
                        · not confirmed
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            </PanelSection>
          </div>
        ) : null}
      </div>

      <ProjectFooter handle={handle} builderHref={builderHref} />
    </div>
  );
}
