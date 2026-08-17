"use client";

import { useState, type ReactNode } from "react";

import { formatDisplayName } from "./builderPageHelpers";
import type { PublicBuilderClient, PublicGitHubStats } from "./publicTypes";

import { AnchoredPopover } from "@/components/ui/AnchoredPopover";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CardMeta } from "@/components/ui/Card";
import { Surface } from "@/components/ui/Surface";
import { VT_RECORD, vtStyle } from "@/lib/continuity";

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

function isWeakLine(value?: string): boolean {
  if (!value) {
    return true;
  }
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length < 18 ||
    normalized === "building..." ||
    normalized === "builder" ||
    normalized === "student"
  );
}

function toDate(v: unknown): Date {
  if (v instanceof Date) {
    return v;
  }
  if (v && typeof v === "object" && "toDate" in v) {
    return (v as { toDate: () => Date }).toDate();
  }
  if (v && typeof v === "object" && "seconds" in v) {
    return new Date((v as { seconds: number }).seconds * 1000);
  }
  const d = new Date(v as string | number);
  return isNaN(d.getTime()) ? new Date() : d;
}

interface Props {
  builder: PublicBuilderClient;
  siteUrl: string;
  projectCount?: number;
  vouchCount?: number;
  workEntryCount?: number;
  /**
   * The strongest work, embedded INSIDE the record frame — identity and
   * work read as one object in the first viewport (WORK-SPEC §4.3), not as
   * a stack of competing cards. When present, the "See the work" scroll
   * CTA is dropped: the work is already in frame.
   */
  featuredWork?: ReactNode;
}

export function ProofPageIdentity({
  builder,
  projectCount = 0,
  vouchCount = 0,
  workEntryCount = 0,
  featuredWork,
}: Props) {
  // Never substitute system copy for the builder's own words — a missing
  // one-liner renders as nothing, not as boilerplate a visitor would
  // attribute to the builder.
  const displayOneLiner = isWeakLine(builder.oneLiner)
    ? null
    : builder.oneLiner;
  const displayBio =
    builder.bio && builder.bio.trim().length > 24 ? builder.bio : null;
  const uniqueTags = [...new Set(builder.tags)];
  const maxTags = 6;
  const visibleTags = uniqueTags.slice(0, maxTags);
  const overflowCount = uniqueTags.length - maxTags;
  const lastActiveDate = toDate(builder.lastActiveAt);
  // Prefer the fine-grained evidenceTrack label when set; fall back to the
  // binary track field so operators still read correctly. Capitalise for display.
  const trackLabel = builder.evidenceTrack
    ? builder.evidenceTrack.charAt(0).toUpperCase() +
      builder.evidenceTrack.slice(1)
    : builder.track === "operator"
      ? "Operator"
      : "Builder";

  return (
    <Surface
      as="section"
      variant="raised"
      radius="lg"
      padding="none"
      className="overflow-hidden"
      // CONTINUITY — this identity frame IS the builder's record shell. It
      // carries the one shared name (VT_RECORD) that the same record holds on
      // the landing preview → /join → here, so navigating between surfaces
      // morphs the record in place instead of reloading. The browser drives
      // the morph (house timing/reduced-motion live in globals.css); the name
      // appears exactly once per page.
      style={vtStyle(VT_RECORD)}
    >
      <div className="border-b border-border px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" appearance="ghost" size="sm">
            Live page
          </Badge>
          <Badge variant="secondary" appearance="light" size="sm">
            {trackLabel}
          </Badge>
          <span className="text-[11px] text-foreground-tertiary">
            {relativeTime(lastActiveDate)}
          </span>
        </div>
      </div>

      <div className="px-5 py-7 sm:px-7 sm:py-9">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div className="min-w-0">
            <div className="flex items-center gap-4">
              <ProofAvatar src={builder.avatarUrl} name={builder.name} />
              <div className="min-w-0">
                <h1 className="text-[28px] font-semibold leading-[1.08] tracking-normal text-foreground sm:text-[36px]">
                  {formatDisplayName(builder.name)}
                </h1>
                {displayOneLiner && (
                  <p className="mt-2 max-w-[680px] text-[15px] leading-6 text-foreground-secondary sm:text-[17px]">
                    {displayOneLiner}
                  </p>
                )}
              </div>
            </div>

            {displayBio && (
              <p className="mt-6 max-w-[720px] text-[14px] leading-6 text-foreground-secondary">
                {displayBio}
              </p>
            )}

            {uniqueTags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {visibleTags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    appearance="light"
                    size="lg"
                  >
                    {tag}
                  </Badge>
                ))}
                {overflowCount > 0 && (
                  // Inspect-on-demand: the browser positions and dismisses
                  // the panel (top layer, light dismiss) — no portal, no JS
                  // positioning.
                  <AnchoredPopover
                    id="identity-tags-overflow"
                    triggerAriaLabel={`Show ${overflowCount} more tags`}
                    trigger={
                      <Badge variant="secondary" appearance="ghost" size="lg">
                        +{overflowCount} more
                      </Badge>
                    }
                  >
                    <div className="flex max-w-[280px] flex-wrap gap-2">
                      {uniqueTags.slice(maxTags).map((tag) => (
                        <Badge
                          key={tag}
                          variant="secondary"
                          appearance="light"
                          size="lg"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </AnchoredPopover>
                )}
              </div>
            )}

            {builder.socialLinks &&
              Object.values(builder.socialLinks).some(Boolean) && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {builder.socialLinks.website && (
                    <ProofLink href={builder.socialLinks.website}>
                      Website
                    </ProofLink>
                  )}
                  {builder.socialLinks.github && (
                    <ProofLink href={builder.socialLinks.github}>
                      GitHub
                    </ProofLink>
                  )}
                  {builder.socialLinks.linkedin && (
                    <ProofLink href={builder.socialLinks.linkedin}>
                      LinkedIn
                    </ProofLink>
                  )}
                  {builder.socialLinks.twitter && (
                    <ProofLink href={builder.socialLinks.twitter}>
                      Twitter
                    </ProofLink>
                  )}
                </div>
              )}

            {/* One primary action. When there's a live build, "Open the
                live work" leaves the page; "See the work" scrolls. With the
                strongest work embedded in this frame, the scroll affordance
                is dead weight — the work is already in view, and the packet
                carries its own "Open work". */}
            {builder.projectUrl ? (
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <a
                    href={builder.projectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open the live work
                  </a>
                </Button>
                {!featuredWork && (
                  <Button asChild variant="secondary" size="lg">
                    <a href="#journey">See the work</a>
                  </Button>
                )}
              </div>
            ) : !featuredWork &&
              projectCount + workEntryCount + vouchCount > 0 ? (
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <a href="#journey">See the work</a>
                </Button>
              </div>
            ) : null}
          </div>

          {projectCount + workEntryCount + vouchCount > 0 ? (
            <aside className="self-start rounded-shell border border-border bg-background p-4">
              <CardMeta className="text-foreground-tertiary">
                At a glance
              </CardMeta>
              <div className="mt-4 grid grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-3">
                <ProofSignal
                  value={projectCount}
                  singular="Project"
                  plural="Projects"
                />
                <ProofSignal
                  value={workEntryCount}
                  singular="Work entry"
                  plural="Work entries"
                />
                <ProofSignal
                  value={vouchCount}
                  singular="Vouch"
                  plural="Vouches"
                />
              </div>
              {builder.githubStats && (
                <div className="mt-4 border-t border-border pt-4">
                  <GitHubStatsRow stats={builder.githubStats} />
                </div>
              )}
            </aside>
          ) : null}
        </div>
      </div>

      {featuredWork && (
        <div className="border-t border-border px-5 py-6 sm:px-7 sm:py-7">
          <div className="mt-0">{featuredWork}</div>
        </div>
      )}
    </Surface>
  );
}

function ProofAvatar({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex size-16 shrink-0 items-center justify-center rounded-card border border-border bg-background text-2xl font-semibold text-foreground sm:size-20">
        {name.charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      width={80}
      height={80}
      onError={() => setFailed(true)}
      className="size-16 shrink-0 rounded-card border border-border object-cover sm:size-20"
    />
  );
}

function ProofSignal({
  value,
  singular,
  plural,
}: {
  value: number;
  singular: string;
  plural: string;
}) {
  // A zero stat tells a visitor nothing — render only what exists.
  if (value === 0) {
    return null;
  }
  const label = value === 1 ? singular : plural;
  // Dense telemetry rows, not tiles: the rail must never be taller than the
  // identity it annotates, or the record frame fills with dead air.
  return (
    <div className="flex items-baseline gap-2">
      <p className="text-trim-cap text-[20px] font-semibold leading-none text-foreground">
        {value}
      </p>
      <p className="text-[11px] text-foreground-tertiary">{label}</p>
    </div>
  );
}

function ProofLink({ href, children }: { href: string; children: string }) {
  return (
    <Button asChild variant="secondary" size="sm">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    </Button>
  );
}

function computeStreak(commitActivity: number[]): number {
  let streak = 0;
  for (let i = commitActivity.length - 1; i >= 0; i--) {
    if (commitActivity[i]! > 0) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

function GitHubStatsRow({ stats }: { stats: PublicGitHubStats }) {
  const totalCommits = stats.commitActivity.reduce((a, b) => a + b, 0);
  const streak = computeStreak(stats.commitActivity);
  const activeWeeks = stats.commitActivity.filter((c) => c > 0).length;
  const avgWeekly =
    activeWeeks > 0 ? Math.round(totalCommits / activeWeeks) : 0;

  const pills: Array<{ icon: string; value: string; label: string }> = [];

  if (totalCommits > 0) {
    pills.push({
      icon: "//",
      value: totalCommits.toLocaleString(),
      label: "commits",
    });
  }
  if (streak > 0) {
    pills.push({
      icon: ">>",
      value: `${streak}`,
      label: `wk streak`,
    });
  }
  if (avgWeekly > 0) {
    pills.push({ icon: "~", value: `${avgWeekly}`, label: "/wk" });
  }
  if (stats.totalStars > 0) {
    pills.push({
      icon: "*",
      value: `${stats.totalStars}`,
      label: "stars",
    });
  }
  if (stats.repoCount > 0) {
    pills.push({
      icon: "#",
      value: `${stats.repoCount}`,
      label: "repos",
    });
  }

  if (pills.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {pills.map((pill, i) => (
        <Badge
          key={i}
          variant="secondary"
          appearance="light"
          size="sm"
          className="gap-1 text-foreground/50"
        >
          <span className="font-mono text-[10px] text-foreground/30">
            {pill.icon}
          </span>
          <span className="font-medium text-foreground/70">{pill.value}</span>
          <span className="text-foreground/40">{pill.label}</span>
        </Badge>
      ))}
    </div>
  );
}
