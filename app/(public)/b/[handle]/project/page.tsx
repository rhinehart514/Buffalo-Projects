import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  getBuilderByHandle,
  getMilestones,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { WEEK_PROMPTS } from "@/types/accelerator";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string }>;
}

function safeHostname(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch (_err) {
    return null;
  }
}

function formatDate(date: unknown): string {
  try {
    const d = date instanceof Date ? date : new Date(date as string);
    return isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
  } catch (_err) {
    return "";
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle);

  if (!builder) {
    return { title: "Project Not Found — Buffalo" };
  }

  const title = builder.projectTitle || `${builder.name}'s Project`;
  const description =
    builder.projectDescription ||
    builder.oneLiner ||
    `${builder.name}'s builder project`;

  const siteUrl = getSiteUrl();

  return {
    title: `${title} by ${builder.name} — Buffalo`,
    description,
    openGraph: {
      title: `${title} by ${builder.name} — Buffalo`,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} by ${builder.name} — Buffalo`,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
  };
}

export default async function ProjectPage({ params }: Props) {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle);

  if (!builder) {
    notFound();
  }

  const [milestones, vouches] = await Promise.all([
    getMilestones(builder.uid),
    getVouchesForBuilder(builder.uid),
  ]);

  const isSolo = builder.mode === "solo";
  const siteUrl = getSiteUrl();

  const sortedMilestones = [...milestones].sort((a, b) => a.week - b.week);
  const firstMilestone = sortedMilestones[0];
  const lastMilestone = sortedMilestones[sortedMilestones.length - 1];

  const projectTitle = builder.projectTitle || `${builder.name}'s Project`;

  // CreativeWork JSON-LD
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: projectTitle,
    description: builder.projectDescription || builder.oneLiner || "",
    creator: {
      "@type": "Person",
      name: builder.name,
      url: `${siteUrl}/b/${handle}`,
    },
    ...(firstMilestone?.submittedAt
      ? {
          datePublished: formatDate(firstMilestone.submittedAt),
        }
      : {}),
    ...(lastMilestone?.submittedAt
      ? {
          dateModified: formatDate(lastMilestone.submittedAt),
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-10">
        {/* ── Back Link ─────────────────────────────────────────── */}
        <Link
          href={`/b/${handle}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground/70 transition-colors"
        >
          &larr; Back to {builder.name}&apos;s project page
        </Link>

        {/* ── Project Header ────────────────────────────────────── */}
        <div className="space-y-4">
          <h1 className="text-2xl font-bold text-foreground">{projectTitle}</h1>

          {builder.projectDescription && (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {builder.projectDescription}
            </p>
          )}

          {/* Tags */}
          {builder.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {builder.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs text-primary"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* ── Live Site Section ──────────────────────────────────── */}
        {builder.projectUrl && (
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            {/* Live site preview */}
            <div className="aspect-video bg-input overflow-hidden relative">
              <iframe
                src={builder.projectUrl}
                title={`${projectTitle} preview`}
                className="w-full h-full border-0 pointer-events-none"
                sandbox="allow-scripts allow-same-origin"
                loading="lazy"
                tabIndex={-1}
                aria-hidden="true"
              />
              <div className="absolute inset-0" aria-hidden="true" />
            </div>

            <div className="p-5 space-y-3">
              {/* Status */}
              <div className="flex items-center gap-2">
                <span className="text-sm">
                  {builder.projectUrlStatus === "live"
                    ? "\uD83D\uDFE2"
                    : builder.projectUrlStatus === "down"
                      ? "\uD83D\uDD34"
                      : "\uD83D\uDFE1"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {builder.projectUrlStatus === "live"
                    ? "Live"
                    : builder.projectUrlStatus === "down"
                      ? "Down"
                      : "Unknown"}
                </span>
              </div>

              {/* Links */}
              <div className="flex items-center gap-4">
                <a
                  href={builder.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary/70 hover:text-primary transition-colors"
                >
                  Visit site &rarr;
                </a>
                {builder.githubRepoUrl && (
                  <a
                    href={builder.githubRepoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary/70 hover:text-primary transition-colors"
                  >
                    View on GitHub &rarr;
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── The Full Story ────────────────────────────────────── */}
        <div className="space-y-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            THE FULL STORY
          </p>

          {sortedMilestones.length > 0 ? (
            <div className="space-y-6">
              {sortedMilestones.map((m) => {
                const weekData = WEEK_PROMPTS[m.week];
                const weekPrompt = weekData
                  ? builder.track in weekData
                    ? weekData[builder.track as keyof typeof weekData]
                    : weekData.builder
                  : null;
                const dateStr = m.submittedAt ? formatDate(m.submittedAt) : "";

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-border bg-card p-5 space-y-4"
                  >
                    {/* Week label + curriculum title + date */}
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-primary/50 uppercase">
                        {isSolo ? `Update ${m.week}` : `Week ${m.week}`}
                        {weekPrompt && (
                          <span className="text-foreground/30 normal-case ml-2">
                            &middot; {weekPrompt.title}
                          </span>
                        )}
                      </p>
                      {dateStr && (
                        <span className="text-[10px] text-foreground/30 block">
                          {dateStr}
                        </span>
                      )}
                    </div>

                    {/* Shipped */}
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">
                        Shipped
                      </p>
                      <p className="text-sm text-foreground/70 leading-relaxed">
                        {m.shipped}
                      </p>
                    </div>

                    {/* Learned */}
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1">
                        Learned
                      </p>
                      <p className="text-sm text-foreground/70 leading-relaxed">
                        {m.learned}
                      </p>
                    </div>

                    {/* Next */}
                    {m.next && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase mb-1">
                          Next
                        </p>
                        <p className="text-sm text-foreground/70 leading-relaxed">
                          {m.next}
                        </p>
                      </div>
                    )}

                    {/* Evidence — larger display with full link text */}
                    {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <p className="text-[10px] text-muted-foreground uppercase">
                          Evidence
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {m.evidenceLinks.map((url) => {
                            const host = safeHostname(url);
                            if (!host) {
                              return null;
                            }
                            return (
                              <a
                                key={url}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 px-3 py-1 text-xs text-blue-400/70 hover:text-blue-400 transition-colors"
                              >
                                {host} &rarr;
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                Just getting started — milestones appear here as {builder.name}{" "}
                ships.
              </p>
            </div>
          )}
        </div>

        {/* ── Impact ────────────────────────────────────────────── */}
        {builder.metricLabel && builder.metricValue && (
          <div className="space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              IMPACT
            </p>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-foreground/70">
                <span className="text-muted-foreground">
                  {builder.metricLabel}:
                </span>{" "}
                <span className="font-medium text-foreground/80">
                  {builder.metricValue}
                </span>
              </p>
              {builder.metricUpdatedAt && (
                <p className="text-[10px] text-foreground/30 mt-1">
                  Updated {formatDate(builder.metricUpdatedAt)}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Built By ──────────────────────────────────────────── */}
        <div className="space-y-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            BUILT BY
          </p>
          <Link
            href={`/b/${handle}`}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:border-border-hover transition-colors group"
          >
            {builder.avatarUrl ? (
              <img
                src={builder.avatarUrl}
                alt={builder.name}
                width={48}
                height={48}
                className="h-12 w-12 rounded-full object-cover border border-border"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/15 border border-blue-500/20 text-lg font-bold text-blue-400">
                {builder.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-medium text-foreground/80 group-hover:text-foreground transition-colors">
                {builder.name}
              </p>
              {builder.oneLiner && (
                <p className="text-xs text-muted-foreground">
                  {builder.oneLiner}
                </p>
              )}
            </div>
          </Link>
        </div>

        {/* ── Vouches (all of them) ─────────────────────────────── */}
        {vouches.length > 0 && (
          <div className="space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              VOUCHES
            </p>
            {vouches.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-border bg-card px-5 py-4 space-y-2"
              >
                <p className="text-sm italic text-muted-foreground leading-relaxed">
                  &ldquo;{v.text}&rdquo;
                </p>
                <p className="text-xs text-muted-foreground">
                  &mdash; {v.authorName}, {v.authorRole}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* ── Footer ────────────────────────────────────────────── */}
        <div className="border-t border-border pt-10 text-center space-y-3">
          <p className="text-xs text-muted-foreground">
            Built with{" "}
            <Link
              href="/"
              className="text-muted-foreground hover:text-blue-400 transition-colors"
            >
              Buffalo
            </Link>
          </p>
          <Link
            href="/signup"
            className="text-sm text-blue-400/60 hover:text-blue-400 transition-colors"
          >
            Start building &rarr;
          </Link>
        </div>
      </div>
    </>
  );
}
