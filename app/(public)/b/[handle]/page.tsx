import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActivityHeatmapWrapper } from "./ActivityHeatmapWrapper";
import {
  AnimatedMilestoneCard,
  AnimatedMilestoneList,
} from "./AnimatedMilestones";
import { QRButton } from "./QRButton";
import { ScrollReveal } from "./ScrollReveal";
import { ShareButton } from "./ShareButton";
import { ViewTracker } from "./ViewTracker";

import {
  getBuilderByHandle,
  getMatchedOpportunities,
  getMilestones,
  getVouchesForBuilder,
  getWorkspaceByCode,
} from "@/services/acceleratorService";
import type { WorkspaceData } from "@/services/acceleratorService";
import { WEEK_PROMPTS } from "@/types/accelerator";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle);

  if (!builder) {
    return { title: "Builder Not Found — Buffalo Projects" };
  }

  const description =
    builder.oneLiner ||
    builder.projectDescription ||
    `${builder.name}'s builder journey`;

  const siteUrl = getSiteUrl();

  return {
    title: `${builder.name} — Buffalo Projects`,
    description,
    openGraph: {
      title: `${builder.name} — Buffalo Projects`,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${builder.name} — Buffalo Projects`,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
  };
}

function safeHostname(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

function relativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);

  if (diffMins < 1) {
    return "Active just now";
  }
  if (diffMins < 60) {
    return `Active ${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return `Active ${diffHours}h ago`;
  }
  if (diffDays === 0) {
    return "Active today";
  }
  if (diffDays === 1) {
    return "Active yesterday";
  }
  if (diffDays < 7) {
    return `Active ${diffDays} days ago`;
  }
  if (diffWeeks < 4) {
    return `Active ${diffWeeks} week${diffWeeks > 1 ? "s" : ""} ago`;
  }
  return `Active ${diffMonths} month${diffMonths !== 1 ? "s" : ""} ago`;
}

function statusDot(status?: "live" | "down" | "unknown"): string {
  if (status === "live") {
    return "\uD83D\uDFE2";
  }
  if (status === "down") {
    return "\uD83D\uDD34";
  }
  return "\uD83D\uDFE1";
}

function statusLabel(status?: "live" | "down" | "unknown"): string {
  if (status === "live") {
    return "Live";
  }
  if (status === "down") {
    return "Down";
  }
  return "Unknown";
}

export default async function BuilderProofPage({ params }: Props) {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle);

  if (!builder) {
    notFound();
  }

  let milestones: Awaited<ReturnType<typeof getMilestones>> = [];
  let opportunities: Awaited<ReturnType<typeof getMatchedOpportunities>> = [];
  let vouches: Awaited<ReturnType<typeof getVouchesForBuilder>> = [];
  let workspace: WorkspaceData | null = null;

  try {
    [milestones, opportunities, vouches] = await Promise.all([
      getMilestones(builder.uid),
      getMatchedOpportunities(builder.tags),
      getVouchesForBuilder(builder.uid),
    ]);
    // Fetch workspace data if builder has one (for canvas → proof page sync)
    if (builder.workspaceCode) {
      workspace = await getWorkspaceByCode(builder.workspaceCode);
    }
  } catch {
    // Firestore indexes may not be ready yet — degrade gracefully
  }

  const isSolo = builder.mode === "solo";
  const trackLabel = builder.track === "operator" ? "Operator" : "Builder";

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: builder.name,
      url: `${siteUrl}/b/${handle}`,
      ...(builder.bio ? { description: builder.bio } : {}),
      ...(builder.oneLiner ? { jobTitle: builder.oneLiner } : {}),
      ...(builder.avatarUrl ? { image: builder.avatarUrl } : {}),
    },
  };

  const displayOneLiner = builder.oneLiner || builder.projectTitle;
  // Deduplicate tags — Firestore can return duplicates, causing React key warnings
  const uniqueTags = [...new Set(builder.tags)];
  const maxTags = 6;
  const visibleTags = uniqueTags.slice(0, maxTags);
  const overflowCount = uniqueTags.length - maxTags;

  const lastActiveDate = (() => {
    const v = builder.lastActiveAt;
    if (v instanceof Date) {
      return v;
    }
    if (
      v &&
      typeof v === "object" &&
      "toDate" in v &&
      typeof (v as { toDate: unknown }).toDate === "function"
    ) {
      return (v as { toDate: () => Date }).toDate();
    }
    if (v && typeof v === "object" && "seconds" in v) {
      return new Date((v as { seconds: number }).seconds * 1000);
    }
    const d = new Date(v as string | number);
    return isNaN(d.getTime()) ? new Date() : d;
  })();

  // Format cohort display nicely — "spring-2026" → "Spring 2026 · Cohort 1"
  const formatCohort = (raw: string): string => {
    const parts = raw.split("-");
    if (parts.length === 2 && parts[0] && parts[1]) {
      const season = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
      return `${season} ${parts[1]} · Cohort 1`;
    }
    return raw;
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto px-6 md:px-8 py-20 md:py-28 max-w-2xl space-y-12">
        <Link
          href="/builders"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors font-mono"
        >
          &larr; Builders
        </Link>
        {/* ── Section 1: Identity ──────────────────────────────────── */}
        <div className="space-y-5">
          {/* Avatar + Name — Apple-style identity block */}
          <div className="flex items-center gap-5">
            {builder.avatarUrl ? (
              <img
                src={builder.avatarUrl}
                alt={builder.name}
                width={96}
                height={96}
                className="h-24 w-24 rounded-full object-cover border border-border shrink-0"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-3xl font-bold text-primary shrink-0">
                {builder.name.charAt(0).toUpperCase()}
              </div>
            )}

            <div>
              <h1 className="text-3xl md:text-4xl font-semibold text-foreground font-display tracking-tight">
                {builder.name}
              </h1>
              {displayOneLiner && (
                <p className="mt-1 text-base text-foreground-secondary">
                  {displayOneLiner}
                </p>
              )}
            </div>
          </div>

          {/* Badges + Activity */}
          <div className="flex flex-wrap items-center gap-2">
            {builder.cohort && (
              <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary">
                {formatCohort(builder.cohort)}
              </span>
            )}
            <span className="rounded-full border border-border bg-input px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              {trackLabel}
            </span>
            <span className="text-[10px] text-foreground/30">
              {relativeTime(lastActiveDate)}
            </span>
          </div>

          {/* Tags */}
          {uniqueTags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs text-primary"
                >
                  {tag}
                </span>
              ))}
              {overflowCount > 0 && (
                <span className="rounded-full bg-secondary border border-border px-3 py-1 text-xs text-muted-foreground">
                  +{overflowCount} more
                </span>
              )}
            </div>
          )}

          {/* Primary CTA + Share */}
          <div className="flex items-center gap-3">
            {builder.projectUrl ? (
              <a
                href={builder.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary text-foreground px-6 py-2.5 text-sm font-medium hover:bg-primary-hover transition-colors"
              >
                See live project ↗
              </a>
            ) : (
              <a
                href="#journey"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary text-foreground px-6 py-2.5 text-sm font-medium hover:bg-primary-hover transition-colors"
              >
                View milestones ↓
              </a>
            )}
            <ShareButton />
            <QRButton url={`${siteUrl}/b/${handle}`} name={builder.name} />
          </div>
        </div>

        {/* ── Section 2: Live Project ─────────────────────────────── */}
        {builder.projectUrl && (
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            {/* Project preview */}
            <div className="aspect-video bg-input overflow-hidden relative">
              <iframe
                src={builder.projectUrl}
                title={`${builder.projectTitle || "Project"} preview`}
                className="w-full h-full border-0 pointer-events-none"
                sandbox="allow-scripts allow-same-origin"
                loading="lazy"
                tabIndex={-1}
                aria-hidden="true"
              />
              <div className="absolute inset-0" aria-hidden="true" />
            </div>

            <div className="p-4 space-y-3">
              {/* Status — only show when monitoring has a definitive result */}
              {builder.projectUrlStatus &&
                builder.projectUrlStatus !== "unknown" && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm">
                      {statusDot(builder.projectUrlStatus)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {statusLabel(builder.projectUrlStatus)}
                    </span>
                  </div>
                )}

              {/* Tech stack from tags — show first few relevant ones */}
              {uniqueTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground self-center mr-1">
                    Tech stack
                  </span>
                  {uniqueTags.slice(0, 4).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Action links */}
              <div className="flex items-center gap-4">
                <a
                  href={builder.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary/70 hover:text-primary transition-colors"
                >
                  Try it ↗
                </a>
                {builder.githubRepoUrl && (
                  <a
                    href={builder.githubRepoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary/70 hover:text-primary transition-colors"
                  >
                    View on GitHub ↗
                  </a>
                )}
                <Link
                  href={`/b/${handle}/project`}
                  className="text-sm text-primary/70 hover:text-primary transition-colors"
                >
                  View full project →
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* ── Section 2.5: Project Thinking (canvas sync) ─────────── */}
        {workspace?.bmcData &&
          (() => {
            const blocks = Object.entries(workspace.bmcData);
            const filledBlocks = blocks.filter(
              ([, v]) => v.items && v.items.length > 0,
            );
            if (filledBlocks.length === 0) {
              return null;
            }

            const valueProp = workspace.bmcData["valuePropositions"]?.items;
            const customers = workspace.bmcData["customerSegments"]?.items;
            // Operator track uses different block names
            const solution = workspace.bmcData["yourSolution"]?.items;
            const stakeholders = workspace.bmcData["stakeholders"]?.items;

            return (
              <ScrollReveal>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                      PROJECT THINKING
                    </p>
                    <Link
                      href={`/b/${handle}/project`}
                      className="text-xs text-primary/60 hover:text-primary transition-colors"
                    >
                      See full project →
                    </Link>
                  </div>
                  <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                    {valueProp && valueProp.length > 0 && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase mb-1">
                          Value Proposition
                        </p>
                        <p className="text-sm text-foreground/70">
                          {valueProp.join(", ")}
                        </p>
                      </div>
                    )}
                    {solution && solution.length > 0 && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase mb-1">
                          Solution
                        </p>
                        <p className="text-sm text-foreground/70">
                          {solution.join(", ")}
                        </p>
                      </div>
                    )}
                    {customers && customers.length > 0 && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase mb-1">
                          Customer Segments
                        </p>
                        <p className="text-sm text-foreground/70">
                          {customers.join(", ")}
                        </p>
                      </div>
                    )}
                    {stakeholders && stakeholders.length > 0 && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase mb-1">
                          Stakeholders
                        </p>
                        <p className="text-sm text-foreground/70">
                          {stakeholders.join(", ")}
                        </p>
                      </div>
                    )}
                    <p className="text-[10px] text-foreground/30">
                      {filledBlocks.length} of {blocks.length} blocks explored
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            );
          })()}

        {/* ── Section 3: Vouches ──────────────────────────────────── */}
        {vouches.length > 0 && (
          <div className="space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              VOUCHES
            </p>
            {vouches.map((v) => (
              <div
                key={v.id}
                className="rounded-lg border border-border bg-card px-4 py-3 space-y-1"
              >
                <p className="text-sm italic text-muted-foreground">
                  &ldquo;{v.text}&rdquo;
                </p>
                <p className="text-xs text-muted-foreground">
                  &mdash; {v.authorName}, {v.authorRole}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* ── Section 4: The Journey ──────────────────────────────── */}
        <ScrollReveal>
          <div id="journey" className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                THE JOURNEY
              </p>
              <Link
                href={`/b/${handle}/project`}
                className="text-xs text-primary/60 hover:text-primary transition-colors"
              >
                View full project &rarr;
              </Link>
            </div>

            <ActivityHeatmapWrapper
              milestones={milestones.map((m) => ({
                week: m.week,
                submittedAt:
                  m.submittedAt instanceof Date
                    ? m.submittedAt
                    : new Date(m.submittedAt as unknown as string),
              }))}
            />

            {milestones.length > 0 ? (
              <AnimatedMilestoneList>
                {milestones
                  .sort((a, b) => a.week - b.week)
                  .map((m) => {
                    const weekPrompt =
                      WEEK_PROMPTS[m.week]?.[builder.track] ?? null;
                    return (
                      <AnimatedMilestoneCard key={m.id}>
                        <div className="rounded-lg border border-border bg-card p-4 mb-3 space-y-2">
                          {/* Week label + curriculum title */}
                          <div className="space-y-0.5">
                            <p className="text-xs font-mono text-primary/50 uppercase">
                              {isSolo ? `Update ${m.week}` : `Week ${m.week}`}
                              {weekPrompt && (
                                <span className="text-foreground/30 normal-case ml-2">
                                  · {weekPrompt.title}
                                </span>
                              )}
                            </p>
                            {m.submittedAt && (
                              <span className="text-[10px] text-foreground/30 block">
                                {(() => {
                                  try {
                                    const d =
                                      m.submittedAt instanceof Date
                                        ? m.submittedAt
                                        : new Date(
                                            m.submittedAt as unknown as string,
                                          );
                                    return isNaN(d.getTime())
                                      ? ""
                                      : d.toLocaleDateString("en-US", {
                                          month: "short",
                                          day: "numeric",
                                          year: "numeric",
                                        });
                                  } catch {
                                    return "";
                                  }
                                })()}
                              </span>
                            )}
                          </div>

                          {/* Shipped */}
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase">
                              Shipped
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {m.shipped}
                            </p>
                          </div>

                          {/* Learned */}
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase">
                              Learned
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {m.learned}
                            </p>
                          </div>

                          {/* Next */}
                          {m.next && (
                            <div>
                              <p className="text-[10px] text-muted-foreground uppercase">
                                Next
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {m.next}
                              </p>
                            </div>
                          )}

                          {/* Evidence — inline pills, never modals */}
                          {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {[...new Set(m.evidenceLinks)].map((url, idx) => {
                                const host = safeHostname(url);
                                if (!host) {
                                  return null;
                                }
                                return (
                                  <a
                                    key={`${m.id}-evidence-${idx}`}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/20 px-2.5 py-0.5 text-[10px] text-primary/70 hover:text-primary transition-colors"
                                  >
                                    {host} ↗
                                  </a>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </AnimatedMilestoneCard>
                    );
                  })}
              </AnimatedMilestoneList>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  {builder.name} is just getting started.
                </p>
                <p className="mt-1 text-xs text-foreground/30">
                  Milestones will appear here as they ship.
                </p>
              </div>
            )}
          </div>
        </ScrollReveal>

        {/* ── Section 5: Metrics ──────────────────────────────────── */}
        {builder.metricLabel && builder.metricValue && (
          <ScrollReveal>
            <div className="space-y-2">
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                IMPACT
              </p>
              <div className="rounded-xl border border-border bg-card p-6">
                <p className="text-3xl font-bold text-foreground">
                  {builder.metricValue}
                </p>
                <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  {builder.metricLabel}
                </p>
                {builder.metricUpdatedAt &&
                  (() => {
                    const d =
                      builder.metricUpdatedAt instanceof Date
                        ? builder.metricUpdatedAt
                        : new Date(
                            builder.metricUpdatedAt as unknown as string,
                          );
                    if (isNaN(d.getTime())) {
                      return null;
                    }
                    const days = Math.floor(
                      (Date.now() - d.getTime()) / 86400000,
                    );
                    const label =
                      days === 0
                        ? "today"
                        : days === 1
                          ? "yesterday"
                          : days < 30
                            ? `${days}d ago`
                            : `${Math.floor(days / 30)}mo ago`;
                    return (
                      <p className="text-[10px] text-foreground/20">
                        Updated {label}
                      </p>
                    );
                  })()}
              </div>
            </div>
          </ScrollReveal>
        )}

        {/* ── Section 6: Body of Work (placeholder — hidden for now) ── */}
        {/*
          BODY OF WORK SECTION — future implementation
          When multi-venture support is built, render here:
          - List of ventures/projects by this builder
          - Each with title, status, and link to its own proof page
          Condition: only show if builder has multiple ventures
        */}

        {/* ── Section 7: Mentored (placeholder — hidden for now) ── */}
        {/*
          MENTORED SECTION — future implementation
          When mentorship tracking is built, render here:
          - Builders this person has mentored
          - Mentor testimonials
          Condition: only show if builder.cohortRole === 'mentor' and has mentored builders
        */}

        {/* ── About ───────────────────────────────────────────────── */}
        {(builder.bio || builder.projectDescription) && (
          <ScrollReveal>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
                About
              </p>
              {builder.bio && (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {builder.bio}
                </p>
              )}
              {builder.projectDescription &&
                builder.projectDescription !== builder.bio && (
                  <p className="text-sm text-muted-foreground leading-relaxed mt-2">
                    {builder.projectDescription}
                  </p>
                )}
            </div>
          </ScrollReveal>
        )}

        {/* ── Social Links ────────────────────────────────────────── */}
        {builder.socialLinks &&
          Object.values(builder.socialLinks).some(Boolean) && (
            <ScrollReveal>
              <div className="flex flex-wrap gap-4">
                {builder.socialLinks.website && (
                  <a
                    href={builder.socialLinks.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground/70 hover:border-border-hover transition-colors"
                  >
                    Website ↗
                  </a>
                )}
                {builder.socialLinks.github && (
                  <a
                    href={builder.socialLinks.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground/70 hover:border-border-hover transition-colors"
                  >
                    GitHub ↗
                  </a>
                )}
                {builder.socialLinks.linkedin && (
                  <a
                    href={builder.socialLinks.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground/70 hover:border-border-hover transition-colors"
                  >
                    LinkedIn ↗
                  </a>
                )}
                {builder.socialLinks.twitter && (
                  <a
                    href={builder.socialLinks.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground/70 hover:border-border-hover transition-colors"
                  >
                    Twitter ↗
                  </a>
                )}
              </div>
            </ScrollReveal>
          )}

        {/* ── Matched Opportunities ───────────────────────────────── */}
        {opportunities.length > 0 && (
          <ScrollReveal>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
                Matched Opportunities
              </p>
              <div className="space-y-2">
                {opportunities.map((opp) => (
                  <div
                    key={opp.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      {opp.link ? (
                        <a
                          href={opp.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-foreground/70 hover:text-primary transition-colors truncate block"
                        >
                          {opp.title}{" "}
                          <span className="text-foreground/30">↗</span>
                        </a>
                      ) : (
                        <p className="text-sm text-foreground/70 truncate">
                          {opp.title}
                        </p>
                      )}
                      {opp.organization && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {opp.organization}
                        </p>
                      )}
                    </div>
                    <span className="ml-3 shrink-0 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] text-primary capitalize">
                      {opp.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        )}

        {/* ── Footer ──────────────────────────────────────────────── */}
        <div className="border-t border-border pt-10 text-center space-y-3">
          <p className="text-xs text-muted-foreground">
            Built with{" "}
            <Link
              href="/"
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Buffalo Projects
            </Link>
          </p>
          <div className="flex items-center justify-center gap-4">
            {builder.cohort && (
              <Link
                href="/program"
                className="text-sm text-primary/60 hover:text-primary transition-colors"
              >
                View cohort →
              </Link>
            )}
            <Link
              href="/signup"
              className="text-sm text-primary/60 hover:text-primary transition-colors"
            >
              Start building →
            </Link>
          </div>
        </div>
      </div>

      <ViewTracker handle={handle} />
    </>
  );
}
