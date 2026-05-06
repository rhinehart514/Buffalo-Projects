import { m } from "framer-motion";

import { ActivityHeatmapWrapper } from "../ActivityHeatmapWrapper";
import {
  AnimatedMilestoneCard,
  AnimatedMilestoneList,
} from "../AnimatedMilestones";
import { OwnerOnlyEmptyState } from "../OwnerOnlyEmptyState";
import { ScrollReveal } from "../ScrollReveal";

import { staggerContainerInView, staggerItemInView } from "@/lib/animations";
import { WEEK_PROMPTS } from "@/types/accelerator";
import type {
  Builder,
  Milestone,
  Project,
  WorkEntry,
} from "@/types/accelerator";

function safeHostname(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch (_err) {
    return null;
  }
}

function isImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    /\.(jpg|jpeg|png|webp|gif)(\?|$)/.test(lower) ||
    lower.includes("firebasestorage.googleapis.com")
  );
}

function formatDateKey(dateKey: string): string {
  return new Date(dateKey + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function groupEntriesByDate(entries: WorkEntry[]): Map<string, WorkEntry[]> {
  const groups = new Map<string, WorkEntry[]>();
  for (const entry of entries) {
    const existing = groups.get(entry.dateKey);
    if (existing) {
      existing.push(entry);
    } else {
      groups.set(entry.dateKey, [entry]);
    }
  }
  return groups;
}

function toDate(d: unknown): Date {
  if (d instanceof Date) {
    return d;
  }
  if (d && typeof d === "object" && "toDate" in d) {
    return (d as { toDate: () => Date }).toDate();
  }
  if (typeof d === "string") {
    const parsed = new Date(d);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  return new Date();
}

function formatDate(d: Date): string {
  return isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}

// ── Evidence rendering (shared between legacy and new milestones) ───

function EvidencePhotos({
  photos,
  idPrefix,
}: {
  photos: string[];
  idPrefix: string;
}) {
  if (photos.length === 0) {
    return null;
  }
  return (
    <div className="grid grid-cols-3 gap-1.5 pt-1">
      {photos.map((url, idx) => (
        <div
          key={`${idPrefix}-photo-${idx}`}
          className="aspect-square rounded-md overflow-hidden"
        >
          <img
            src={url}
            alt={`Evidence photo ${idx + 1}`}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        </div>
      ))}
    </div>
  );
}

function EvidenceLinks({
  links,
  idPrefix,
}: {
  links: string[];
  idPrefix: string;
}) {
  if (links.length === 0) {
    return null;
  }
  const imageLinks = links.filter(isImageUrl);
  const nonImageLinks = [...new Set(links)].filter((url) => !isImageUrl(url));
  return (
    <div className="space-y-1.5 pt-1">
      {imageLinks.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5">
          {imageLinks.map((url, idx) => (
            <div
              key={`${idPrefix}-img-${idx}`}
              className="aspect-square rounded-md overflow-hidden"
            >
              <img
                src={url}
                alt={`Evidence ${idx + 1}`}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      )}
      {nonImageLinks.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {nonImageLinks.map((url, idx) => {
            const host = safeHostname(url);
            if (!host) {
              return null;
            }
            return (
              <a
                key={`${idPrefix}-evidence-${idx}`}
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
  );
}

// ── Component ───────────────────────────────────────────────────────

interface Props {
  builder: Builder;
  milestones: Milestone[];
  newMilestones?: Milestone[];
  projects?: Project[];
  workEntries?: WorkEntry[];
  handle: string;
  commitActivity?: number[];
}

export function ProofPageJourney({
  builder,
  milestones,
  newMilestones = [],
  projects = [],
  workEntries = [],
  commitActivity,
}: Props) {
  const isSolo = builder.mode === "solo";
  const hasWorkEntries = workEntries.length > 0;
  const entryGroups = groupEntriesByDate(workEntries);
  const sortedDates = [...entryGroups.keys()].sort((a, b) =>
    b.localeCompare(a),
  );

  // Build a project name lookup for new milestones
  const projectNames = new Map<string, string>();
  for (const p of projects) {
    projectNames.set(p.id, p.title);
  }

  // Combine both milestone sources: new milestones first (they're the primary
  // going forward), then legacy milestones that don't have a matching new one.
  const hasNewMilestones = newMilestones.length > 0;
  const hasLegacyMilestones = milestones.length > 0;
  const hasAnyMilestones = hasNewMilestones || hasLegacyMilestones;
  const hasCommitActivity = commitActivity && commitActivity.some((c) => c > 0);
  const hasAnyContent = hasAnyMilestones || hasWorkEntries || hasCommitActivity;

  return (
    <ScrollReveal>
      <div id="journey" className="space-y-4">
        {/* Only show header when there's content or for owners (handled by OwnerOnlyEmptyState) */}
        {hasAnyContent && (
          <div className="flex items-center justify-between mb-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              THE JOURNEY
            </p>
          </div>
        )}

        {/* Only show the heatmap when there's actual activity to display.
            The commit heatmap is GitHub-only — hide it entirely for builders
            without GitHub connected rather than showing an empty grid. */}
        {(hasLegacyMilestones ||
          (commitActivity && commitActivity.some((c) => c > 0))) && (
          <ActivityHeatmapWrapper
            milestones={milestones
              .filter((m) => m.week !== undefined)
              .map((m) => ({
                week: m.week!,
                submittedAt:
                  m.createdAt instanceof Date
                    ? m.createdAt
                    : new Date(m.createdAt as unknown as string),
              }))}
            commitActivity={commitActivity}
          />
        )}

        {/* ── Work Entries (auto-logged activity) ────────────────── */}
        {hasWorkEntries && (
          <m.div
            className="space-y-3"
            variants={staggerContainerInView}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
          >
            {sortedDates.map((dateKey) => {
              const dayEntries = entryGroups.get(dateKey)!;
              const commitCount = dayEntries.filter(
                (e) => e.source === "github_commit",
              ).length;
              const repoSet = new Set(
                dayEntries
                  .filter((e) => e.githubData?.repoName)
                  .map((e) => e.githubData!.repoName),
              );

              return (
                <m.div
                  key={dateKey}
                  variants={staggerItemInView}
                  className="rounded-lg border border-glass-border bg-glass-fill p-4 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-mono text-primary/50 uppercase">
                      {formatDateKey(dateKey)}
                    </p>
                    {commitCount > 0 && (
                      <span className="text-[10px] text-foreground/30">
                        {commitCount} commit{commitCount !== 1 ? "s" : ""}
                        {repoSet.size > 0 && ` to ${[...repoSet].join(", ")}`}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayEntries.map((entry) => (
                      <div key={entry.id} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-foreground/20 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm text-foreground-secondary leading-snug">
                            {entry.title}
                          </p>
                          {entry.annotation && (
                            <p className="text-xs text-foreground-secondary/60 italic mt-0.5">
                              {entry.annotation}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </m.div>
              );
            })}
          </m.div>
        )}

        {/* ── New Milestones (subcollection, project-linked) ─────── */}
        {hasNewMilestones && (
          <AnimatedMilestoneList>
            {newMilestones
              .sort(
                (a, b) =>
                  toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime(),
              )
              .map((m) => {
                const projectName = m.projectId
                  ? projectNames.get(m.projectId)
                  : undefined;
                const date = toDate(m.createdAt);
                return (
                  <AnimatedMilestoneCard key={m.id}>
                    <div className="rounded-lg border border-glass-border bg-glass-fill p-4 mb-3 space-y-2">
                      <div className="space-y-0.5">
                        <p className="text-xs font-mono text-primary/50 uppercase">
                          {projectName ?? "Update"}
                          {m.week !== undefined && (
                            <span className="text-foreground/30 normal-case ml-2">
                              · Week {m.week}
                            </span>
                          )}
                        </p>
                        <span className="text-[10px] text-foreground/30 block">
                          {formatDate(date)}
                        </span>
                      </div>

                      <div>
                        <p className="text-[10px] text-foreground-secondary uppercase">
                          Shipped
                        </p>
                        <p className="text-sm text-foreground-secondary">
                          {m.shipped}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-foreground-secondary uppercase">
                          Learned
                        </p>
                        <p className="text-sm text-foreground-secondary">
                          {m.learned}
                        </p>
                      </div>

                      {m.next && (
                        <div>
                          <p className="text-[10px] text-foreground-secondary uppercase">
                            Next
                          </p>
                          <p className="text-sm text-foreground-secondary">
                            {m.next}
                          </p>
                        </div>
                      )}

                      {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                        <EvidenceLinks
                          links={m.evidenceLinks}
                          idPrefix={m.id}
                        />
                      )}
                    </div>
                  </AnimatedMilestoneCard>
                );
              })}
          </AnimatedMilestoneList>
        )}

        {/* ── Legacy Milestones (submissions collection) ─────────── */}
        {hasLegacyMilestones && (
          <AnimatedMilestoneList>
            {milestones
              .filter((m) => m.week !== undefined)
              .sort((a, b) => a.week! - b.week!)
              .map((m) => {
                const weekData = WEEK_PROMPTS[m.week!];
                const weekPrompt = weekData
                  ? builder.track in weekData
                    ? weekData[builder.track as keyof typeof weekData]
                    : weekData.builder
                  : null;
                return (
                  <AnimatedMilestoneCard key={m.id}>
                    <div className="rounded-lg border border-glass-border bg-glass-fill p-4 mb-3 space-y-2">
                      <div className="space-y-0.5">
                        <p className="text-xs font-mono text-primary/50 uppercase">
                          {isSolo ? `Update ${m.week}` : `Week ${m.week}`}
                          {weekPrompt && (
                            <span className="text-foreground/30 normal-case ml-2">
                              · {weekPrompt.title}
                            </span>
                          )}
                        </p>
                        {m.createdAt && (
                          <span className="text-[10px] text-foreground/30 block">
                            {formatDate(toDate(m.createdAt))}
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-[10px] text-foreground-secondary uppercase">
                          Shipped
                        </p>
                        <p className="text-sm text-foreground-secondary">
                          {m.shipped}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-foreground-secondary uppercase">
                          Learned
                        </p>
                        <p className="text-sm text-foreground-secondary">
                          {m.learned}
                        </p>
                      </div>

                      {m.next && (
                        <div>
                          <p className="text-[10px] text-foreground-secondary uppercase">
                            Next
                          </p>
                          <p className="text-sm text-foreground-secondary">
                            {m.next}
                          </p>
                        </div>
                      )}

                      <EvidencePhotos
                        photos={m.photoUrls ?? []}
                        idPrefix={m.id}
                      />

                      {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                        <EvidenceLinks
                          links={m.evidenceLinks}
                          idPrefix={m.id}
                        />
                      )}
                    </div>
                  </AnimatedMilestoneCard>
                );
              })}
          </AnimatedMilestoneList>
        )}

        {/* ── Empty state (owner only — visitors see nothing) ───── */}
        {!hasAnyMilestones && !hasWorkEntries && (
          <>
            <div className="rounded-[26px] border border-white/[0.09] bg-white/[0.04] p-5 shadow-[0_22px_80px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-[64px] sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-[620px]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7C8599]">
                    Evidence queue
                  </p>
                  <h2 className="mt-2 text-[22px] font-semibold text-[#F4F7FB]">
                    Proof in progress.
                  </h2>
                  <p className="mt-3 text-[14px] leading-6 text-[#9AA3B5]">
                    This page is live before it is finished. The next useful
                    proof will be shipped artifacts, dated work logs, and named
                    witnesses attached here as they appear.
                  </p>
                </div>
                <div className="grid min-w-[220px] gap-2 text-[12px] text-[#AAB3C4]">
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-2">
                    Artifact links
                  </span>
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-2">
                    Dated progress
                  </span>
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.035] px-3 py-2">
                    External vouches
                  </span>
                </div>
              </div>
            </div>
            <OwnerOnlyEmptyState
              builderUid={builder.uid}
              message="Your journey starts with your first milestone."
              actionLabel="Log a milestone"
              actionHref="/app/log"
            />
          </>
        )}
      </div>
    </ScrollReveal>
  );
}
