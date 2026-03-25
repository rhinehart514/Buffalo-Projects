"use client";

import { useAutoAnimate } from "@formkit/auto-animate/react";
import { useState } from "react";

import { MilestoneForm } from "./MilestoneForm";

import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";

interface DashboardLogWorkProps {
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

export function DashboardLogWork({
  builder,
  milestones,
  onSubmitMilestone,
  onUpdateMilestone,
}: DashboardLogWorkProps) {
  const [showForm, setShowForm] = useState(milestones.length === 0);
  const [editingWeek, setEditingWeek] = useState<Week | null>(null);
  const [listParent] = useAutoAnimate();

  const currentWeek = Math.min(milestones.length + 1, 5) as Week;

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

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Log Work</h3>
          <p className="text-xs text-muted-foreground">
            {milestones.length} milestone{milestones.length !== 1 ? "s" : ""}{" "}
            shipped
          </p>
        </div>
        {milestones.length > 0 && !showForm && editingWeek === null && (
          <button
            onClick={() => setShowForm(true)}
            className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            + Milestone
          </button>
        )}
      </div>

      {/* Editing a past milestone */}
      {editingWeek !== null &&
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

      {/* New milestone form */}
      {editingWeek === null && showForm && (
        <MilestoneForm
          week={currentWeek}
          track={builder.track}
          onSubmit={onSubmitMilestone}
        />
      )}

      {/* History */}
      {milestones.length > 0 && editingWeek === null && (
        <div ref={listParent} className="space-y-2">
          {milestones
            .slice()
            .sort((a, b) => b.week - a.week)
            .map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-border bg-surface p-3 space-y-1.5"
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
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {m.shipped}
                </p>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
