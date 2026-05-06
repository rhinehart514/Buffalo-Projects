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
  builder: Builder;
  siteUrl: string;
  projectCount?: number;
  vouchCount?: number;
  workEntryCount?: number;
}

export function ProofPageIdentity({
  builder,
  projectCount = 0,
  vouchCount = 0,
  workEntryCount = 0,
}: Props) {
  const displayOneLiner = isWeakLine(builder.oneLiner)
    ? "Turning shipped work, source signals, and outside validation into one inspectable proof page."
    : builder.oneLiner;
  const displayBio =
    builder.bio && builder.bio.trim().length > 24
      ? builder.bio
      : "This page is built to make the work legible: what exists, what changed, who saw it, and what evidence can be inspected.";
  const uniqueTags = [...new Set(builder.tags)];
  const maxTags = 6;
  const visibleTags = uniqueTags.slice(0, maxTags);
  const overflowCount = uniqueTags.length - maxTags;
  const lastActiveDate = toDate(builder.lastActiveAt);
  const trackLabel = builder.track === "operator" ? "Operator" : "Builder";

  return (
    <m.section
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="overflow-hidden rounded-[30px] border border-white/[0.09] bg-white/[0.045] shadow-[0_32px_120px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-[64px]"
    >
      <div className="border-b border-white/[0.06] px-5 py-4 sm:px-7">
        <m.div
          variants={itemVariants}
          className="flex flex-wrap items-center gap-2"
        >
          <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#7C8599]">
            Proof page
          </span>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-1 text-[11px] text-[#9AA3B5]">
            {trackLabel}
          </span>
          {builder.cohort && (
            <span className="rounded-full border border-[#3B82F6]/20 bg-[#3B82F6]/10 px-3 py-1 text-[11px] text-[#93C5FD]">
              {formatCohort(builder.cohort)}
            </span>
          )}
          <span className="text-[11px] text-[#646D7E]">
            {relativeTime(lastActiveDate)}
          </span>
        </m.div>
      </div>

      <div className="px-5 py-7 sm:px-7 sm:py-9">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div className="min-w-0">
            <m.div variants={itemVariants} className="flex items-center gap-4">
              {builder.avatarUrl ? (
                <img
                  src={builder.avatarUrl}
                  alt={builder.name}
                  width={80}
                  height={80}
                  className="h-16 w-16 shrink-0 rounded-2xl border border-white/[0.09] object-cover sm:h-20 sm:w-20"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/[0.09] bg-white/[0.06] text-2xl font-semibold text-[#DDE5F2] sm:h-20 sm:w-20">
                  {builder.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-[32px] font-semibold leading-[1.05] tracking-normal text-[#F4F7FB] sm:text-[44px]">
                  {builder.name}
                </h1>
                {displayOneLiner && (
                  <p className="mt-2 max-w-[680px] text-[15px] leading-6 text-[#AAB3C4] sm:text-[17px]">
                    {displayOneLiner}
                  </p>
                )}
              </div>
            </m.div>

            <m.p
              variants={itemVariants}
              className="mt-6 max-w-[720px] text-[14px] leading-6 text-[#9AA3B5]"
            >
              {displayBio}
            </m.p>

            {uniqueTags.length > 0 && (
              <m.div
                variants={itemVariants}
                className="mt-6 flex flex-wrap gap-2"
              >
                {visibleTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[12px] text-[#DDE5F2]"
                  >
                    {tag}
                  </span>
                ))}
                {overflowCount > 0 && (
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[12px] text-[#7C8599]">
                    +{overflowCount} more
                  </span>
                )}
              </m.div>
            )}

            {builder.socialLinks &&
              Object.values(builder.socialLinks).some(Boolean) && (
                <m.div
                  variants={itemVariants}
                  className="mt-6 flex flex-wrap gap-2"
                >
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
                </m.div>
              )}

            <m.div
              variants={itemVariants}
              className="mt-7 flex flex-wrap gap-3"
            >
              {builder.projectUrl ? (
                <a
                  href={builder.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center rounded-full bg-[#F4F7FB] px-5 text-[13px] font-semibold text-[#07090D] transition-colors hover:bg-white"
                >
                  Open live work
                </a>
              ) : (
                <a
                  href="#journey"
                  className="inline-flex h-10 items-center rounded-full bg-[#F4F7FB] px-5 text-[13px] font-semibold text-[#07090D] transition-colors hover:bg-white"
                >
                  Read the evidence
                </a>
              )}
              <a
                href="#projects"
                className="inline-flex h-10 items-center rounded-full border border-white/[0.1] bg-white/[0.045] px-5 text-[13px] font-medium text-[#DDE5F2] transition-colors hover:bg-white/[0.075]"
              >
                Inspect artifacts
              </a>
            </m.div>
          </div>

          <m.aside
            variants={itemVariants}
            className="rounded-[22px] border border-white/[0.08] bg-[#090B11]/80 p-4"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#7C8599]">
              Proof signals
            </p>
            <p className="mt-2 text-[12px] leading-5 text-[#9AA3B5]">
              {projectCount + workEntryCount + vouchCount > 0
                ? "Evidence is attached and ready to inspect."
                : "Proof is being assembled. The frame is live; artifacts and witnesses come next."}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 lg:grid-cols-1">
              <ProofSignal value={projectCount} label="Artifacts" />
              <ProofSignal value={workEntryCount} label="Signals" />
              <ProofSignal value={vouchCount} label="Witnesses" />
            </div>
            {builder.githubStats && (
              <div className="mt-4 border-t border-white/[0.06] pt-4">
                <GitHubStatsRow stats={builder.githubStats} />
              </div>
            )}
          </m.aside>
        </div>
      </div>
    </m.section>
  );
}

function ProofSignal({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-[16px] border border-white/[0.07] bg-white/[0.035] px-3 py-3">
      <p className="text-[24px] font-semibold leading-none text-[#F4F7FB]">
        {value > 0 ? value : "-"}
      </p>
      <p className="mt-1 text-[11px] text-[#7C8599]">{label}</p>
      {value === 0 && (
        <p className="mt-1 text-[10px] text-[#646D7E]">Pending</p>
      )}
    </div>
  );
}

function ProofLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-9 items-center rounded-full border border-white/[0.08] bg-white/[0.035] px-3 text-[12px] text-[#AAB3C4] transition-colors hover:bg-white/[0.06] hover:text-[#F4F7FB]"
    >
      {children}
    </a>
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
