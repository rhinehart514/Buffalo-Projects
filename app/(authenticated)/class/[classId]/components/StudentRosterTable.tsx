"use client";

import Link from "next/link";

import type { RosterEntry } from "@/types/institutional";

interface StudentRosterTableProps {
  roster: RosterEntry[];
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) {
    return "—";
  }
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  } catch (_err) {
    return "—";
  }
}

export function StudentRosterTable({ roster }: StudentRosterTableProps) {
  if (roster.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          No students have joined yet.
        </p>
        <p className="mt-1 text-xs text-foreground/30">
          Share your invite link to get started.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="pb-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                Student
              </th>
              <th className="pb-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                Project
              </th>
              <th className="pb-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                Latest Entry
              </th>
              <th className="pb-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                Status
              </th>
              <th className="pb-2"></th>
            </tr>
          </thead>
          <tbody>
            {roster.map((entry) => (
              <tr key={entry.builderId} className="border-b border-border/50">
                <td className="py-3">
                  <p className="font-medium text-foreground">{entry.name}</p>
                  <p className="text-xs text-muted-foreground">
                    @{entry.handle}
                  </p>
                </td>
                <td className="py-3 text-muted-foreground">
                  {entry.projectTitle || "—"}
                </td>
                <td className="py-3 text-muted-foreground">
                  {entry.latestMilestoneWeek
                    ? `Week ${entry.latestMilestoneWeek} · ${formatDate(entry.latestMilestoneDate)}`
                    : "No entries yet"}
                </td>
                <td className="py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      entry.latestMilestoneWeek
                        ? "bg-success/10 text-success border border-success/20"
                        : "bg-input text-muted-foreground border border-border"
                    }`}
                  >
                    {entry.latestMilestoneWeek ? "Active" : "Not started"}
                  </span>
                </td>
                <td className="py-3 text-right">
                  <Link
                    href={`/b/${entry.handle}`}
                    target="_blank"
                    className="text-xs text-primary/60 hover:text-primary transition-colors"
                  >
                    View page ↗
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-2">
        {roster.map((entry) => (
          <Link
            key={entry.builderId}
            href={`/b/${entry.handle}`}
            target="_blank"
            className="block rounded-lg border border-border bg-card p-3 space-y-1 hover:border-border-hover transition-colors"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-foreground">
                {entry.name}
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  entry.latestMilestoneWeek
                    ? "bg-success/10 text-success"
                    : "bg-input text-muted-foreground"
                }`}
              >
                {entry.latestMilestoneWeek ? "Active" : "Not started"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {entry.projectTitle || "No project yet"}
            </p>
            {entry.latestMilestoneWeek && (
              <p className="text-xs text-foreground/30">
                Week {entry.latestMilestoneWeek} ·{" "}
                {formatDate(entry.latestMilestoneDate)}
              </p>
            )}
          </Link>
        ))}
      </div>
    </>
  );
}
