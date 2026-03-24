"use client";

import Link from "next/link";
import { useState } from "react";

import { MilestoneForm } from "./MilestoneForm";
import { WeeklyPlan } from "./WeeklyPlan";

import { cn } from "@/lib/utils";
import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";
import { WEEK_CURRICULUM } from "@/types/accelerator";

interface ThisWeekProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
  onSubmitMilestone: (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => Promise<void>;
  onUpdateMilestone?: (
    week: Week,
    data: {
      shipped: string;
      learned: string;
      next: string;
      evidenceLinks: string[];
    },
  ) => Promise<void>;
}

export function ThisWeek({
  builder,
  milestones,
  onSubmitMilestone,
  onUpdateMilestone,
}: ThisWeekProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingWeek, setEditingWeek] = useState<Week | null>(null);
  const isSolo = builder.mode === "solo";
  const currentWeek = isSolo
    ? (Math.min(milestones.length + 1, 5) as Week)
    : (builder.currentWeek ?? 1);
  const curriculum = WEEK_CURRICULUM[currentWeek][builder.track];
  const currentMilestone = isSolo
    ? null
    : milestones.find((m) => m.week === currentWeek);
  const completedWeeks = new Set(milestones.map((m) => m.week));
  const isCompleted = builder.status === "completed" || milestones.length >= 5;

  // Previously submitted milestones (excluding the one being edited)
  const pastMilestones = milestones
    .filter((m) => (isSolo ? true : m.week !== currentWeek))
    .slice()
    .sort((a, b) => b.week - a.week);

  const handleStartEdit = (week: Week) => {
    setEditingWeek(week);
    setShowForm(false);
  };

  const handleCancelEdit = () => {
    setEditingWeek(null);
  };

  const handleUpdateMilestone = async (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => {
    if (!editingWeek || !onUpdateMilestone) {
      return;
    }
    await onUpdateMilestone(editingWeek, data);
    setEditingWeek(null);
  };

  // Solo builder — freeform milestone flow
  if (isSolo) {
    return (
      <div id="milestone-form" className="space-y-5">
        {/* Milestone count header */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-primary/70 uppercase tracking-wider">
            {milestones.length} milestone{milestones.length !== 1 ? "s" : ""}{" "}
            shipped
          </span>
          {milestones.length >= 5 && (
            <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[10px] text-success font-medium">
              Proof page complete
            </span>
          )}
        </div>

        {/* Editing a past milestone */}
        {editingWeek !== null &&
          (() => {
            const editMilestone = milestones.find(
              (m) => m.week === editingWeek,
            );
            if (!editMilestone) {
              return null;
            }
            return (
              <MilestoneForm
                week={editingWeek}
                track={builder.track}
                onSubmit={handleUpdateMilestone}
                initialValues={{
                  shipped: editMilestone.shipped,
                  learned: editMilestone.learned,
                  next: editMilestone.next,
                  evidenceLinks: editMilestone.evidenceLinks ?? [],
                }}
                submitLabel="Update milestone"
                onCancelEdit={handleCancelEdit}
              />
            );
          })()}

        {/* Implementation intention prompt */}
        {editingWeek === null && milestones.length < 5 && (
          <WeeklyPlan
            builderId={builder.uid}
            currentWeek={currentWeek}
            hasSubmittedMilestone={false}
          />
        )}

        {/* Submit new milestone */}
        {editingWeek === null && milestones.length < 5 ? (
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                What did you ship?
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Log what you built, what you learned, and what&apos;s next.
              </p>
            </div>
            {showForm ? (
              <MilestoneForm
                week={currentWeek}
                track={builder.track}
                onSubmit={onSubmitMilestone}
              />
            ) : (
              <button
                onClick={() => setShowForm(true)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
              >
                Submit milestone #{milestones.length + 1}
              </button>
            )}
          </div>
        ) : editingWeek === null && milestones.length >= 5 ? (
          <div className="rounded-xl border border-success/20 bg-success/[0.04] p-6 space-y-4 text-center">
            <p className="text-lg font-semibold text-success">
              All milestones shipped
            </p>
            <p className="text-sm text-muted-foreground">
              Your proof page is live — share it with anyone who should see what
              you built.
            </p>
            <Link
              href={`/b/${builder.handle}`}
              className="inline-flex items-center gap-2 rounded-full bg-success px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
            >
              View your proof page →
            </Link>
          </div>
        ) : null}

        {/* Previous milestones */}
        {milestones.length > 0 && editingWeek === null && (
          <div className="space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              History
            </p>
            {milestones
              .slice()
              .sort((a, b) => b.week - a.week)
              .map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-border bg-card p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-mono text-primary/50 uppercase tracking-wider">
                      Milestone {m.week}
                    </p>
                    {onUpdateMilestone && (
                      <button
                        onClick={() => handleStartEdit(m.week)}
                        className="text-[10px] text-muted-foreground hover:text-primary transition-colors"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase">
                      Shipped:{" "}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {m.shipped}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase">
                      Learned:{" "}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {m.learned}
                    </span>
                  </div>
                  {m.next && (
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase">
                        Next:{" "}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {m.next}
                      </span>
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>
    );
  }

  // Completed builder — celebration state
  if (isCompleted && currentMilestone) {
    return (
      <div className="space-y-5">
        {/* Week arc — all done */}
        <div className="flex items-stretch gap-1">
          {([1, 2, 3, 4, 5] as Week[]).map((week) => (
            <div
              key={week}
              className="flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 border border-success/20 bg-success/[0.04]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/15 text-[10px] font-bold text-success">
                ✓
              </span>
              <span className="text-[9px] leading-tight text-center text-success/50">
                {
                  ["Orient", "Build", "Distribute", "Iterate", "Demo Day"][
                    week - 1
                  ]
                }
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-success/20 bg-success/[0.04] p-6 space-y-4 text-center">
          <p className="text-lg font-semibold text-success">Program complete</p>
          <p className="text-sm text-muted-foreground">
            You shipped 5 milestones. Your proof page is live — share it with
            employers, mentors, and anyone who should see what you built.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href={`/b/${builder.handle}`}
              className="inline-flex items-center gap-2 rounded-full bg-success px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
            >
              View your proof page →
            </Link>
            {builder.workspaceCode && (
              <Link
                href={`/edit/${builder.workspaceCode}`}
                className="text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                Edit project
              </Link>
            )}
          </div>
        </div>

        {/* Completed milestones with edit */}
        {pastMilestones.length > 0 && (
          <MilestoneHistory
            milestones={pastMilestones}
            editingWeek={editingWeek}
            onStartEdit={onUpdateMilestone ? handleStartEdit : undefined}
            onCancelEdit={handleCancelEdit}
            onUpdate={handleUpdateMilestone}
            track={builder.track}
          />
        )}
      </div>
    );
  }

  return (
    <div id="milestone-form" className="space-y-5">
      {/* Week arc — the 5-week journey */}
      <div className="flex items-stretch gap-1">
        {([1, 2, 3, 4, 5] as Week[]).map((week) => {
          const done = completedWeeks.has(week);
          const isCurrent = week === currentWeek;
          const weekNames = [
            "Orient",
            "Build",
            "Distribute",
            "Iterate",
            "Demo Day",
          ];
          return (
            <div
              key={week}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 transition-all",
                isCurrent
                  ? "border border-primary/30 bg-primary/[0.08]"
                  : done
                    ? "border border-success/20 bg-success/[0.04]"
                    : "border border-border/40 bg-card",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold",
                  isCurrent
                    ? "bg-primary/20 text-primary"
                    : done
                      ? "bg-success/15 text-success"
                      : "bg-secondary text-muted-foreground",
                )}
              >
                {done ? "✓" : week}
              </span>
              <span
                className={cn(
                  "text-[9px] leading-tight text-center",
                  isCurrent
                    ? "text-primary/70"
                    : done
                      ? "text-success/50"
                      : "text-muted-foreground",
                )}
              >
                {weekNames[week - 1]}
              </span>
            </div>
          );
        })}
      </div>

      {/* Curriculum content */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-5">
        {/* Title + description */}
        <div>
          <p className="text-xs font-mono text-primary/70 uppercase tracking-wider mb-1">
            Week {currentWeek}
          </p>
          <h2 className="text-xl font-semibold text-foreground">
            {curriculum.title}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {curriculum.description}
          </p>
        </div>

        {/* Topics */}
        <div className="space-y-2">
          {curriculum.topics.map((topic) => (
            <div key={topic} className="flex items-start gap-2.5">
              <span className="mt-1.5 block h-1.5 w-1.5 shrink-0 rounded-full bg-primary/30" />
              <span className="text-sm text-muted-foreground">{topic}</span>
            </div>
          ))}
        </div>

        {/* Fresh / Building guidance */}
        {(curriculum.fresh || curriculum.building) && (
          <div className="grid gap-3 md:grid-cols-2">
            {curriculum.fresh && (
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">
                  Starting fresh?
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {curriculum.fresh}
                </p>
              </div>
            )}
            {curriculum.building && (
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">
                  Already building?
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {curriculum.building}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Deliverable */}
        <p className="text-sm text-muted-foreground">
          <span className="text-primary/70">Deliverable:</span>{" "}
          {curriculum.deliverable}
        </p>

        {/* Implementation intention prompt */}
        <WeeklyPlan
          builderId={builder.uid}
          currentWeek={currentWeek}
          hasSubmittedMilestone={!!currentMilestone}
        />

        {/* Primary CTA or Submitted state */}
        {editingWeek === currentWeek ? (
          (() => {
            const editMilestone = milestones.find(
              (m) => m.week === editingWeek,
            );
            if (!editMilestone) {
              return null;
            }
            return (
              <MilestoneForm
                week={editingWeek}
                track={builder.track}
                onSubmit={handleUpdateMilestone}
                initialValues={{
                  shipped: editMilestone.shipped,
                  learned: editMilestone.learned,
                  next: editMilestone.next,
                  evidenceLinks: editMilestone.evidenceLinks ?? [],
                }}
                submitLabel="Update milestone"
                onCancelEdit={handleCancelEdit}
              />
            );
          })()
        ) : currentMilestone ? (
          <div className="rounded-lg border border-success/20 bg-success/[0.04] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success/20 text-[10px] text-success font-bold">
                  ✓
                </span>
                <p className="text-sm font-medium text-success/80">
                  Week {currentWeek} submitted
                </p>
              </div>
              {onUpdateMilestone && (
                <button
                  onClick={() => handleStartEdit(currentWeek)}
                  className="text-xs text-muted-foreground hover:text-primary transition-colors"
                >
                  Edit
                </button>
              )}
            </div>
            <div className="space-y-2 text-sm">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  Shipped
                </p>
                <p className="text-muted-foreground">
                  {currentMilestone.shipped}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  Learned
                </p>
                <p className="text-muted-foreground">
                  {currentMilestone.learned}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  Next
                </p>
                <p className="text-muted-foreground">{currentMilestone.next}</p>
              </div>
            </div>
            {currentMilestone.evidenceLinks &&
              currentMilestone.evidenceLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {currentMilestone.evidenceLinks.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-secondary border border-border px-2.5 py-1 text-xs text-primary/70 hover:text-primary transition-colors"
                    >
                      {(() => {
                        try {
                          return new URL(url).hostname;
                        } catch {
                          return url;
                        }
                      })()}{" "}
                      ↗
                    </a>
                  ))}
                </div>
              )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Primary CTA */}
            <div className="flex items-center gap-3">
              {builder.workspaceCode ? (
                <Link
                  href={`/edit/${builder.workspaceCode}`}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
                >
                  Open your project
                  <span className="text-foreground/60">→</span>
                </Link>
              ) : (
                <button
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
                >
                  Submit your milestone
                </button>
              )}
              <button
                onClick={() => setShowForm(!showForm)}
                className="text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                {showForm ? "Hide form" : "Submit milestone"}
              </button>
            </div>

            {/* Collapsible milestone form */}
            {showForm && (
              <MilestoneForm
                week={currentWeek}
                track={builder.track}
                onSubmit={onSubmitMilestone}
              />
            )}
          </div>
        )}
      </div>

      {/* Completed milestones summary */}
      {pastMilestones.length > 0 && editingWeek === null && (
        <MilestoneHistory
          milestones={pastMilestones}
          editingWeek={editingWeek}
          onStartEdit={onUpdateMilestone ? handleStartEdit : undefined}
          onCancelEdit={handleCancelEdit}
          onUpdate={handleUpdateMilestone}
          track={builder.track}
        />
      )}

      {/* Editing a past milestone (not the current week) */}
      {editingWeek !== null &&
        editingWeek !== currentWeek &&
        (() => {
          const editMilestone = milestones.find((m) => m.week === editingWeek);
          if (!editMilestone) {
            return null;
          }
          return (
            <MilestoneForm
              week={editingWeek}
              track={builder.track}
              onSubmit={handleUpdateMilestone}
              initialValues={{
                shipped: editMilestone.shipped,
                learned: editMilestone.learned,
                next: editMilestone.next,
                evidenceLinks: editMilestone.evidenceLinks ?? [],
              }}
              submitLabel="Update milestone"
              onCancelEdit={handleCancelEdit}
            />
          );
        })()}
    </div>
  );
}

/** Compact list of previously submitted milestones with edit buttons */
function MilestoneHistory({
  milestones,
  editingWeek,
  onStartEdit,
  onCancelEdit: _onCancelEdit,
  onUpdate: _onUpdate,
  track: _track,
}: {
  milestones: WeeklyMilestone[];
  editingWeek: Week | null;
  onStartEdit?: (week: Week) => void;
  onCancelEdit: () => void;
  onUpdate: (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => Promise<void>;
  track: string;
}) {
  if (editingWeek !== null) {
    return null;
  }

  return (
    <div className="space-y-2">
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        Previous milestones
      </p>
      {milestones.map((m) => (
        <div
          key={m.id}
          className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-[10px] text-success font-bold">
            ✓
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground truncate">
              <span className="text-muted-foreground">Week {m.week}:</span>{" "}
              {m.shipped.length > 60
                ? `${m.shipped.slice(0, 60)}...`
                : m.shipped}
            </p>
          </div>
          {onStartEdit && (
            <button
              onClick={() => onStartEdit(m.week)}
              className="shrink-0 text-[10px] text-muted-foreground hover:text-primary transition-colors"
            >
              Edit
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
