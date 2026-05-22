import { OwnerOnlyEmptyState } from "../OwnerOnlyEmptyState";

import { Badge, Card, CardMeta, Dot } from "@/components/ui-next";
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
}

export function ProofPageJourney({
  builder,
  milestones,
  newMilestones = [],
  projects = [],
  workEntries = [],
  commitActivity,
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
  const evidenceCount =
    workEntries.length + newMilestones.length + milestones.length;

  return (
    <div id="journey" className="flex flex-col gap-5">
      {/* Only show header when there's content or for owners (handled by OwnerOnlyEmptyState) */}
      {hasAnyContent && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
              Timeline
            </p>
            <h2 className="mt-2 text-[22px] font-semibold text-foreground">
              Dated project evidence, newest first.
            </h2>
            <p className="mt-2 max-w-[620px] text-[13px] leading-5 text-foreground-secondary">
              Milestones, source imports, and logged updates are grouped by when
              the work happened.
            </p>
          </div>
          {evidenceCount > 0 && (
            <Badge variant="secondary" appearance="light" size="lg">
              {evidenceCount} evidence item
              {evidenceCount === 1 ? "" : "s"}
            </Badge>
          )}
        </div>
      )}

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
                className="relative"
              >
                <Dot
                  variant="primary"
                  className="absolute -left-[21px] top-5 size-2.5 border border-border shadow-sm sm:-left-[25px]"
                />
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
                    {formatDateKey(dateKey)}
                  </p>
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
                  className="mb-3 flex flex-col gap-3"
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
                  className="mb-3 flex flex-col gap-3"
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
        <>
          <Card variant="panel" padding="md" className="sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="max-w-[620px]">
                <CardMeta className="text-foreground-tertiary">
                  Evidence queue
                </CardMeta>
                <h2 className="mt-2 text-[22px] font-semibold text-foreground">
                  Project in progress.
                </h2>
                <p className="mt-3 text-[14px] leading-6 text-foreground-secondary">
                  This page is live before it is finished. The next useful
                  project evidence will be shipped artifacts, dated work logs,
                  and named witnesses attached here as they appear.
                </p>
              </div>
              <div className="grid min-w-[220px] gap-2 text-[12px] text-foreground-secondary">
                <Badge
                  variant="outline"
                  size="lg"
                  className="h-auto justify-start py-2"
                >
                  Artifact links
                </Badge>
                <Badge
                  variant="outline"
                  size="lg"
                  className="h-auto justify-start py-2"
                >
                  Dated progress
                </Badge>
                <Badge
                  variant="outline"
                  size="lg"
                  className="h-auto justify-start py-2"
                >
                  External vouches
                </Badge>
              </div>
            </div>
          </Card>
          <OwnerOnlyEmptyState
            builderUid={builder.uid}
            message="Your journey starts with your first milestone."
            actionLabel="Add a milestone"
            actionHref="/app"
          />
        </>
      )}
    </div>
  );
}
