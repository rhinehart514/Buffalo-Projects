import Link from "next/link";

import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";

interface MemberCardsProps {
  members: Builder[];
  milestones: WeeklyMilestone[];
  currentWeek: Week;
  currentUserId: string;
}

export function MemberCards({
  members,
  milestones,
  currentWeek,
  currentUserId,
}: MemberCardsProps) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
        Members
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {members.map((member) => {
          const hasCurrentWeekMilestone = milestones.some(
            (m) => m.builderId === member.uid && m.week === currentWeek,
          );
          const isCurrentUser = member.uid === currentUserId;

          return (
            <Link
              key={member.uid}
              href={`/b/${member.handle}`}
              className="group rounded-xl border border-border bg-card p-4 hover:border-primary/30 hover:bg-primary/[0.04] transition-all block"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                  {member.name}
                </p>
                <span className="text-foreground/30 group-hover:text-primary/60 transition-colors text-xs">
                  →
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {member.projectTitle || "No project yet"}
              </p>
              {!hasCurrentWeekMilestone &&
                (isCurrentUser ? (
                  <Link
                    href="/dashboard#milestone-form"
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1 block text-xs text-primary hover:text-primary/80 transition-colors"
                  >
                    Submit your milestone →
                  </Link>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground/60">
                    Not submitted yet
                  </p>
                ))}
              <div className="mt-2 flex items-center gap-1">
                {([1, 2, 3, 4, 5] as Week[]).map((w) => {
                  const hasMilestone = milestones.some(
                    (m) => m.builderId === member.uid && m.week === w,
                  );
                  return (
                    <span
                      key={w}
                      className={`h-1.5 flex-1 rounded-full ${
                        hasMilestone
                          ? "bg-success/40"
                          : w <= (member.currentWeek ?? 0)
                            ? "bg-primary/20"
                            : "bg-secondary"
                      }`}
                    />
                  );
                })}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
