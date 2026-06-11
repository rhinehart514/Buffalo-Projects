import type { CSSProperties } from "react";

import { ProofPageJourneyOwnerEmpty } from "./ProofPageJourneyOwnerEmpty";
import { TimelineReplayButton } from "./TimelineReplayButton";

import {
  Badge,
  Card,
  CardMeta,
  Dot,
  VelocityGraph,
  type VelocityDay,
} from "@/components/ui-next";
import type { Builder, Milestone, Project, WorkEntry } from "@/types/domain";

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

function sourceLabel(source: WorkEntry["source"]): string {
  switch (source) {
    case "github_commit":
      return "GitHub commit";
    case "github_release":
      return "GitHub release";
    case "mcp":
      return "Logged by agent";
    case "cli":
      return "Via CLI";
    case "agent":
      return "Logged by AI";
    default:
      return "Logged by builder";
  }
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

function publicVelocityDays(entries: WorkEntry[]): VelocityDay[] {
  const byDate = new Map<string, number>();
  for (const entry of entries) {
    byDate.set(entry.dateKey, (byDate.get(entry.dateKey) ?? 0) + 1);
  }
  const dates = [...byDate.keys()].sort();
  if (dates.length === 0) {
    return [];
  }

  const first = new Date(dates[0]! + "T12:00:00");
  const last = new Date(dates[dates.length - 1]! + "T12:00:00");
  const days: VelocityDay[] = [];
  for (
    let cursor = new Date(first);
    cursor.getTime() <= last.getTime();
    cursor.setDate(cursor.getDate() + 1)
  ) {
    const date = cursor.toISOString().slice(0, 10);
    const count = byDate.get(date) ?? 0;
    days.push({
      date,
      count,
      title: `${date}: ${count} public work ${count === 1 ? "entry" : "entries"}`,
    });
  }
  return days.slice(-91);
}

// The velocity graph is a steady-state instrument: it visualizes a cadence.
// Below a real cadence it renders as mostly-empty squares — which reads as
// "this person barely shows up" — so it earns its place only once the work
// spans enough days to show a pattern. The headline counts live in the
// identity block; this card carries the graph, not a second copy of them.
const PUBLIC_CADENCE_DAYS = 5;

function PublicVelocityRecord({ entries }: { entries: WorkEntry[] }) {
  if (entries.length === 0) {
    return null;
  }

  const activeDays = new Set(entries.map((entry) => entry.dateKey)).size;
  if (activeDays < PUBLIC_CADENCE_DAYS) {
    return null;
  }

  const velocityDays = publicVelocityDays(entries);
  const latest = [...entries].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey),
  )[0];
  const latestDate = latest ? formatDateKey(latest.dateKey) : null;

  return (
    <Card variant="panel" padding="md" radius="xl">
      <CardMeta>Public work velocity</CardMeta>
      <h3 className="mt-2 text-[18px] font-semibold text-foreground">
        {latest?.title ?? "Recent work"}
      </h3>
      {latestDate ? (
        <p className="mt-1 text-[12px] text-foreground-secondary">
          Latest public entry on {latestDate}.
        </p>
      ) : null}
      <div className="mt-4 overflow-x-auto pb-1">
        <VelocityGraph
          data={velocityDays}
          intensity="absolute"
          caption={`Public work activity across ${activeDays} active day${
            activeDays === 1 ? "" : "s"
          }`}
        />
      </div>
    </Card>
  );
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
    <div className="flex flex-col gap-1.5 pt-1">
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
              <Badge
                key={`${idPrefix}-evidence-${idx}`}
                asChild
                variant="secondary"
                appearance="light"
                size="sm"
              >
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {host} ↗
                </a>
              </Badge>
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
  /** Draft project count — used only for the owner-only empty state nudge. */
  draftCount?: number;
}

export function ProofPageJourney({
  builder,
  milestones,
  newMilestones = [],
  projects = [],
  workEntries = [],
  commitActivity,
  draftCount = 0,
}: Props) {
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
  const workItemCount =
    workEntries.length + newMilestones.length + milestones.length;

  // ── Replay order ──────────────────────────────────────────────────
  // Every timeline card gets its chronological rank (oldest = 0) across
  // day groups and both milestone sources, so the replay reconstructs
  // the record in the order the work actually happened — regardless of
  // the newest-first display order.
  const replayOrder = new Map(
    [
      ...sortedDates.map((dateKey) => ({
        key: `day-${dateKey}`,
        time: new Date(dateKey + "T12:00:00").getTime(),
      })),
      ...newMilestones.map((m) => ({
        key: `milestone-${m.id}`,
        time: toDate(m.createdAt).getTime(),
      })),
      ...milestones.map((m) => ({
        key: `legacy-${m.id}`,
        time: toDate(m.createdAt).getTime(),
      })),
    ]
      .sort((a, b) => a.time - b.time)
      .map((item, index) => [item.key, index] as const),
  );
  const replayItemCount = replayOrder.size;

  return (
    <div id="journey" className="flex scroll-mt-24 flex-col gap-5">
      {/* Only show header when there's content or for owners (handled by OwnerOnlyEmptyState) */}
      {hasAnyContent && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Timeline</p>
            <h2 className="mt-2 text-[22px] font-semibold text-foreground">
              Public work velocity, newest first.
            </h2>
            <p className="mt-2 max-w-[620px] text-[13px] leading-5 text-foreground-secondary">
              Logged work, project milestones, sources, and validation are
              grouped by when the work happened.
            </p>
          </div>
          {workItemCount > 0 && (
            <div className="flex items-center gap-2">
              {/* Replay earns its place once there is a sequence to watch. */}
              {replayItemCount >= 3 && (
                <TimelineReplayButton itemCount={replayItemCount} />
              )}
              <Badge variant="secondary" appearance="light" size="lg">
                {workItemCount} {workItemCount === 1 ? "entry" : "entries"}
              </Badge>
            </div>
          )}
        </div>
      )}

      <PublicVelocityRecord entries={workEntries} />

      {/* ── Work Entries (auto-logged activity) ────────────────── */}
      {hasWorkEntries && (
        <div className="relative flex flex-col gap-3 pl-4 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-border sm:pl-5 sm:before:left-[9px]">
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
              <Card
                key={dateKey}
                variant="panel"
                padding="sm"
                className="replay-item relative"
                style={
                  {
                    "--replay-order": replayOrder.get(`day-${dateKey}`),
                  } as CSSProperties
                }
              >
                <Dot
                  variant="primary"
                  className="absolute -left-[21px] top-5 size-2.5 border border-border shadow-sm sm:-left-[25px]"
                />
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="eyebrow-strong">{formatDateKey(dateKey)}</p>
                  {commitCount > 0 && (
                    <span className="text-[11px] text-foreground-tertiary">
                      {commitCount} commit{commitCount !== 1 ? "s" : ""}
                      {repoSet.size > 0 && ` to ${[...repoSet].join(", ")}`}
                    </span>
                  )}
                </div>
                <div className="mt-3 divide-y divide-border">
                  {dayEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <Dot className="mt-1.5 size-1.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm leading-snug text-foreground">
                          {entry.title}
                        </p>
                        <p className="mt-1 text-[11px] text-foreground-tertiary">
                          {sourceLabel(entry.source)}
                          {entry.projectId && projectNames.get(entry.projectId)
                            ? ` · ${projectNames.get(entry.projectId)}`
                            : ""}
                        </p>
                        {entry.annotation && (
                          <p className="mt-1 text-xs leading-5 text-foreground-secondary">
                            {entry.annotation}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── New Milestones (subcollection, project-linked) ─────── */}
      {hasNewMilestones && (
        <div className="flex flex-col gap-3">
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
                <Card
                  key={m.id}
                  variant="panel"
                  padding="sm"
                  className="replay-item mb-3 flex flex-col gap-3"
                  style={
                    {
                      "--replay-order": replayOrder.get(`milestone-${m.id}`),
                    } as CSSProperties
                  }
                >
                  <div className="flex flex-col gap-0.5">
                    <CardMeta className="text-foreground-tertiary">
                      {projectName ?? "Update"}
                    </CardMeta>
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
                    <EvidenceLinks links={m.evidenceLinks} idPrefix={m.id} />
                  )}
                </Card>
              );
            })}
        </div>
      )}

      {/* ── Legacy Milestones (submissions collection) ─────────── */}
      {hasLegacyMilestones && (
        <div className="flex flex-col gap-3">
          {milestones
            .sort(
              (a, b) =>
                toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime(),
            )
            .map((m, idx) => {
              return (
                <Card
                  key={m.id}
                  variant="panel"
                  padding="sm"
                  className="replay-item mb-3 flex flex-col gap-3"
                  style={
                    {
                      "--replay-order": replayOrder.get(`legacy-${m.id}`),
                    } as CSSProperties
                  }
                >
                  <div className="flex flex-col gap-0.5">
                    <CardMeta className="text-foreground-tertiary">
                      Update {milestones.length - idx}
                    </CardMeta>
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

                  <EvidencePhotos photos={m.photoUrls ?? []} idPrefix={m.id} />

                  {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                    <EvidenceLinks links={m.evidenceLinks} idPrefix={m.id} />
                  )}
                </Card>
              );
            })}
        </div>
      )}

      {/* ── Empty state (owner only — visitors see nothing) ───── */}
      {!hasAnyMilestones && !hasWorkEntries && (
        <ProofPageJourneyOwnerEmpty
          builderUid={builder.uid}
          draftCount={draftCount}
          publishedProjectCount={projects.length}
        />
      )}
    </div>
  );
}
