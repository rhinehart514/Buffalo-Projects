"use client";

import { m } from "framer-motion";

import { butterTransition } from "@/lib/animations";
import type { Builder, GitHubStats } from "@/types/accelerator";

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: butterTransition },
};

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

function formatCohort(raw: string): string {
  const parts = raw.split("-");
  if (parts.length === 2 && parts[0] && parts[1]) {
    const season = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    return `${season} ${parts[1]} · Cohort 1`;
  }
  return raw;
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
  builder: Builder;
  siteUrl: string;
}

export function ProofPageIdentity({ builder }: Props) {
  const displayOneLiner = builder.oneLiner;
  const uniqueTags = [...new Set(builder.tags)];
  const maxTags = 6;
  const visibleTags = uniqueTags.slice(0, maxTags);
  const overflowCount = uniqueTags.length - maxTags;
  const lastActiveDate = toDate(builder.lastActiveAt);
  const trackLabel = builder.track === "operator" ? "Operator" : "Builder";

  return (
    <m.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="space-y-5"
    >
      {/* Avatar + Name */}
      <m.div
        variants={itemVariants}
        className="flex items-center gap-3 sm:gap-5"
      >
        {builder.avatarUrl ? (
          <img
            src={builder.avatarUrl}
            alt={builder.name}
            width={96}
            height={96}
            className="h-16 w-16 sm:h-24 sm:w-24 rounded-full object-cover border border-glass-border shrink-0"
          />
        ) : (
          <div className="flex h-16 w-16 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-2xl sm:text-3xl font-bold text-primary shrink-0">
            {builder.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-foreground font-display tracking-tight">
            {builder.name}
          </h1>
          {displayOneLiner && (
            <p className="mt-1 text-sm sm:text-base text-foreground-secondary">
              {displayOneLiner}
            </p>
          )}
        </div>
      </m.div>

      {/* Badges + Activity */}
      <m.div
        variants={itemVariants}
        className="flex flex-wrap items-center gap-2"
      >
        {builder.cohort && (
          <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary">
            {formatCohort(builder.cohort)}
          </span>
        )}
        <span className="rounded-full border border-glass-border bg-glass-fill px-2.5 py-0.5 text-[10px] font-medium text-foreground-secondary uppercase tracking-wider">
          {trackLabel}
        </span>
        <span className="text-[10px] text-foreground/30">
          {relativeTime(lastActiveDate)}
        </span>
      </m.div>

      {/* GitHub Stats Row */}
      {builder.githubStats && (
        <m.div variants={itemVariants}>
          <GitHubStatsRow stats={builder.githubStats} />
        </m.div>
      )}

      {/* Tags */}
      {uniqueTags.length > 0 && (
        <m.div variants={itemVariants} className="flex flex-wrap gap-2">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs text-primary"
            >
              {tag}
            </span>
          ))}
          {overflowCount > 0 && (
            <span className="rounded-full bg-glass-fill-elevated border border-glass-border px-3 py-1 text-xs text-foreground-secondary">
              +{overflowCount} more
            </span>
          )}
        </m.div>
      )}

      {/* Bio */}
      {builder.bio && (
        <m.div variants={itemVariants}>
          <p className="text-sm text-foreground-secondary leading-relaxed">
            {builder.bio}
          </p>
        </m.div>
      )}

      {/* Social Links */}
      {builder.socialLinks &&
        Object.values(builder.socialLinks).some(Boolean) && (
          <m.div variants={itemVariants} className="flex flex-wrap gap-3">
            {builder.socialLinks.website && (
              <a
                href={builder.socialLinks.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-border-hover transition-colors"
              >
                Website ↗
              </a>
            )}
            {builder.socialLinks.github && (
              <a
                href={builder.socialLinks.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-border-hover transition-colors"
              >
                GitHub ↗
              </a>
            )}
            {builder.socialLinks.linkedin && (
              <a
                href={builder.socialLinks.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-border-hover transition-colors"
              >
                LinkedIn ↗
              </a>
            )}
            {builder.socialLinks.twitter && (
              <a
                href={builder.socialLinks.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-border-hover transition-colors"
              >
                Twitter ↗
              </a>
            )}
          </m.div>
        )}

      {/* CTA */}
      <m.div variants={itemVariants} className="flex items-center gap-3">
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
        {/* ShareButton and QRButton are client components — rendered by parent */}
      </m.div>
    </m.div>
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

function GitHubStatsRow({ stats }: { stats: GitHubStats }) {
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
        <span
          key={i}
          className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-2.5 py-0.5 text-xs text-foreground/50"
        >
          <span className="font-mono text-[10px] text-foreground/30">
            {pill.icon}
          </span>
          <span className="font-medium text-foreground/70">{pill.value}</span>
          <span className="text-foreground/40">{pill.label}</span>
        </span>
      ))}
    </div>
  );
}
