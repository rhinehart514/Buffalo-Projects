import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ShareButton } from "./ShareButton";

import {
  getBuilderByHandle,
  getMatchedOpportunities,
  getMilestones,
} from "@/services/acceleratorService";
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
    builder.projectDescription || `${builder.name}'s builder journey`;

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

export default async function BuilderProofPage({ params }: Props) {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle);

  if (!builder) {
    notFound();
  }

  const [milestones, opportunities] = await Promise.all([
    getMilestones(builder.uid),
    getMatchedOpportunities(builder.tags),
  ]);

  const isSolo = builder.mode === "solo";
  const trackLabel = builder.track === "operator" ? "Operator" : "Builder";
  const completedWeeks = milestones.length;

  const latestMilestone =
    milestones.length > 0
      ? milestones.reduce((latest, m) => {
          const latestTime =
            latest.submittedAt instanceof Date
              ? latest.submittedAt.getTime()
              : new Date(latest.submittedAt).getTime();
          const mTime =
            m.submittedAt instanceof Date
              ? m.submittedAt.getTime()
              : new Date(m.submittedAt).getTime();
          return mTime > latestTime ? m : latest;
        })
      : null;
  const lastUpdatedDate = latestMilestone
    ? latestMilestone.submittedAt instanceof Date
      ? latestMilestone.submittedAt
      : new Date(latestMilestone.submittedAt)
    : null;

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: builder.name,
      url: `${siteUrl}/b/${handle}`,
      ...(builder.bio ? { description: builder.bio } : {}),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-12">
        {/* Header */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-medium text-blue-400 uppercase tracking-wider">
              {trackLabel} Track
            </span>
            {builder.cohort && (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-medium text-white/50 uppercase tracking-wider">
                {builder.cohort}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            {builder.avatarUrl ? (
              <img
                src={builder.avatarUrl}
                alt={builder.name}
                width={56}
                height={56}
                className="h-14 w-14 rounded-full object-cover border border-white/[0.08]"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-500/15 border border-blue-500/20 text-xl font-bold text-blue-400">
                {builder.name.charAt(0).toUpperCase()}
              </div>
            )}
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-white">
              {builder.name}
            </h1>
          </div>

          {builder.projectTitle && (
            <p className="mt-3 text-lg text-white/60">{builder.projectTitle}</p>
          )}

          {builder.bio && (
            <p className="mt-2 text-sm text-white/50">{builder.bio}</p>
          )}
          {builder.projectUrl && (
            <a
              href={builder.projectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm text-blue-400/70 hover:text-blue-400 transition-colors"
            >
              {safeHostname(builder.projectUrl) || "View project"} ↗
            </a>
          )}
          <div className="mt-4 flex items-center gap-4">
            <ShareButton />
            {lastUpdatedDate && (
              <span className="text-xs text-white/40">
                Last updated{" "}
                {lastUpdatedDate.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            )}
          </div>
        </div>

        {/* Journey */}
        <div className="space-y-4">
          <p className="text-xs font-mono text-white/55 uppercase tracking-wider">
            The Journey
          </p>

          {/* Progress bar */}
          <div
            className="flex items-center gap-1"
            role="progressbar"
            aria-valuenow={completedWeeks}
            aria-valuemin={0}
            aria-valuemax={5}
            aria-label={
              isSolo
                ? `${completedWeeks} milestones completed`
                : `${completedWeeks} of 5 weeks completed`
            }
          >
            {([1, 2, 3, 4, 5] as const).map((week) => {
              const hasMilestone = milestones.some((m) => m.week === week);
              return (
                <div key={week} className="flex-1 space-y-1">
                  <div
                    className={`h-2 rounded-full ${
                      hasMilestone ? "bg-blue-500/60" : "bg-white/[0.06]"
                    }`}
                  />
                  <p
                    className={`text-[9px] text-center ${hasMilestone ? "text-blue-400/50" : "text-white/40"}`}
                  >
                    {isSolo ? `#${week}` : `W${week}`}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-white/40">
            {isSolo
              ? `${completedWeeks} milestone${completedWeeks !== 1 ? "s" : ""} completed`
              : `${completedWeeks} of 5 weeks completed`}
          </p>

          {/* Milestone cards */}
          {milestones.length > 0 ? (
            <div className="space-y-3">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-mono text-blue-400/50 uppercase tracking-wider">
                      {isSolo ? `Update ${m.week}` : `Week ${m.week}`}
                    </p>
                    {m.submittedAt && (
                      <span className="text-[10px] text-white/30">
                        {(() => {
                          try {
                            const d =
                              m.submittedAt instanceof Date
                                ? m.submittedAt
                                : new Date(m.submittedAt as unknown as string);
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
                  <div>
                    <p className="text-[10px] font-medium text-white/50 uppercase">
                      Shipped
                    </p>
                    <p className="text-sm text-white/60">{m.shipped}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-white/50 uppercase">
                      Learned
                    </p>
                    <p className="text-sm text-white/60">{m.learned}</p>
                  </div>
                  {m.next && (
                    <div>
                      <p className="text-[10px] font-medium text-white/50 uppercase">
                        Next
                      </p>
                      <p className="text-sm text-white/60">{m.next}</p>
                    </div>
                  )}
                  {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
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
                            className="text-xs text-blue-400/60 hover:text-blue-400 transition-colors"
                          >
                            {host} ↗
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5">
              <p className="text-sm text-white/50">Just getting started</p>
            </div>
          )}
        </div>

        {/* About */}
        {builder.projectDescription && (
          <div>
            <p className="text-xs font-mono text-white/55 uppercase tracking-wider mb-3">
              About
            </p>
            <p className="text-sm text-white/60 leading-relaxed">
              {builder.projectDescription}
            </p>
          </div>
        )}

        {/* Tags */}
        {builder.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {builder.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-white/[0.06] border border-white/[0.12] px-3 py-1 text-xs text-white/60"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Matched Opportunities */}
        {opportunities.length > 0 && (
          <div>
            <p className="text-xs font-mono text-white/55 uppercase tracking-wider mb-3">
              Matched Opportunities
            </p>
            <div className="space-y-2">
              {opportunities.map((opp) => (
                <div
                  key={opp.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.02] px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    {opp.link ? (
                      <a
                        href={opp.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-white/70 hover:text-blue-400 transition-colors truncate block"
                      >
                        {opp.title} <span className="text-white/30">↗</span>
                      </a>
                    ) : (
                      <p className="text-sm text-white/70 truncate">
                        {opp.title}
                      </p>
                    )}
                    {opp.organization && (
                      <p className="text-xs text-white/40 mt-0.5">
                        {opp.organization}
                      </p>
                    )}
                  </div>
                  <span className="ml-3 shrink-0 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[10px] text-blue-400 capitalize">
                    {opp.type}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Social Links */}
        {builder.socialLinks &&
          Object.values(builder.socialLinks).some(Boolean) && (
            <div className="flex flex-wrap gap-3">
              {builder.socialLinks.website && (
                <a
                  href={builder.socialLinks.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-white/50 hover:text-blue-400 transition-colors"
                >
                  Website ↗
                </a>
              )}
              {builder.socialLinks.github && (
                <a
                  href={builder.socialLinks.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-white/50 hover:text-blue-400 transition-colors"
                >
                  GitHub ↗
                </a>
              )}
              {builder.socialLinks.linkedin && (
                <a
                  href={builder.socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-white/50 hover:text-blue-400 transition-colors"
                >
                  LinkedIn ↗
                </a>
              )}
              {builder.socialLinks.twitter && (
                <a
                  href={builder.socialLinks.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-white/50 hover:text-blue-400 transition-colors"
                >
                  Twitter ↗
                </a>
              )}
            </div>
          )}

        {/* Footer */}
        <div className="border-t border-white/[0.06] pt-10 text-center">
          <p className="text-xs text-white/40">
            Built with{" "}
            <Link
              href="/"
              className="text-white/50 hover:text-blue-400 transition-colors"
            >
              Buffalo Projects
            </Link>
          </p>
          <Link
            href="/signup"
            className="mt-3 inline-block text-sm text-blue-400/60 hover:text-blue-400 transition-colors"
          >
            Start building →
          </Link>
        </div>
      </div>
    </>
  );
}
