import Link from "next/link";
import type React from "react";

import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";

interface MilestonesSectionProps {
  milestonesByWeek: Record<number, WeeklyMilestone[]>;
  memberMap: Map<string, Builder>;
  currentWeek: Week;
  getNewCommentCount: (milestone: WeeklyMilestone) => number;
  commentText: Record<string, string>;
  setCommentText: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  handleComment: (submissionId: string) => Promise<void>;
  submittingComment: string | null;
}

export function MilestonesSection({
  milestonesByWeek,
  memberMap,
  currentWeek,
  getNewCommentCount,
  commentText,
  setCommentText,
  handleComment,
  submittingComment,
}: MilestonesSectionProps) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
        Milestones
      </p>

      {Object.keys(milestonesByWeek).length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center">
          <p className="text-sm text-muted-foreground">
            No milestones submitted yet
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {([5, 4, 3, 2, 1] as Week[])
            .filter((w) => milestonesByWeek[w])
            .map((week) => {
              const isCurrentWeek = week === currentWeek;
              return (
                <div key={week} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                      Week {week}
                    </p>
                    {isCurrentWeek && (
                      <span className="rounded-full bg-primary/15 border border-primary/30 px-2 py-0.5 text-[9px] font-medium text-primary uppercase tracking-wider">
                        This Week
                      </span>
                    )}
                  </div>
                  {milestonesByWeek[week]!.map((milestone) => {
                    const author = memberMap.get(milestone.builderId);
                    const newCount = getNewCommentCount(milestone);
                    return (
                      <div
                        key={milestone.id}
                        className={`rounded-xl p-5 space-y-3 ${
                          isCurrentWeek
                            ? "border border-primary/20 bg-primary/[0.03]"
                            : "border border-border bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {author?.handle ? (
                            <Link
                              href={`/b/${author.handle}`}
                              className="text-sm font-medium text-foreground hover:text-primary transition-colors"
                            >
                              {author.name}
                            </Link>
                          ) : (
                            <span className="text-sm font-medium text-foreground">
                              {author?.name ?? "Unknown"}
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground">
                            {author?.track === "operator"
                              ? "Operator"
                              : "Builder"}
                          </span>
                          {milestone.submittedAt && (
                            <span className="text-[10px] text-foreground/30">
                              {(() => {
                                try {
                                  const d =
                                    milestone.submittedAt instanceof Date
                                      ? milestone.submittedAt
                                      : new Date(
                                          milestone.submittedAt as unknown as string,
                                        );
                                  return isNaN(d.getTime())
                                    ? ""
                                    : d.toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                      });
                                } catch (_err) {
                                  return "";
                                }
                              })()}
                            </span>
                          )}
                          {newCount > 0 && (
                            <span className="rounded-full bg-primary/20 border border-primary/30 px-1.5 py-0.5 text-[9px] font-medium text-primary">
                              {newCount} new
                            </span>
                          )}
                        </div>

                        <div className="space-y-2 text-sm">
                          <div>
                            <span className="text-[10px] font-medium text-muted-foreground uppercase">
                              Shipped:{" "}
                            </span>
                            <span className="text-muted-foreground">
                              {milestone.shipped}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-medium text-muted-foreground uppercase">
                              Learned:{" "}
                            </span>
                            <span className="text-muted-foreground">
                              {milestone.learned}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-medium text-muted-foreground uppercase">
                              Next:{" "}
                            </span>
                            <span className="text-muted-foreground">
                              {milestone.next}
                            </span>
                          </div>
                        </div>

                        {milestone.evidenceLinks &&
                          milestone.evidenceLinks.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {milestone.evidenceLinks.map((url) => {
                                let hostname: string;
                                try {
                                  hostname = new URL(url).hostname;
                                } catch (_err) {
                                  hostname = url;
                                }
                                return (
                                  <a
                                    key={url}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-full bg-secondary border border-border px-2.5 py-1 text-xs text-primary/70 hover:text-primary transition-colors"
                                  >
                                    {hostname} ↗
                                  </a>
                                );
                              })}
                            </div>
                          )}

                        {milestone.comments?.length > 0 && (
                          <div className="border-t border-border pt-3 space-y-2">
                            {milestone.comments.map((c, i) => (
                              <div
                                key={i}
                                className="text-xs flex items-baseline gap-2"
                              >
                                <span className="font-medium text-muted-foreground shrink-0">
                                  {c.authorName}
                                </span>
                                <span className="text-muted-foreground flex-1">
                                  {c.text}
                                </span>
                                {c.createdAt && (
                                  <span className="text-[10px] text-muted-foreground shrink-0">
                                    {new Date(
                                      String(c.createdAt),
                                    ).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {isCurrentWeek && (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={commentText[milestone.id] ?? ""}
                              onChange={(e) =>
                                setCommentText((prev) => ({
                                  ...prev,
                                  [milestone.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void handleComment(milestone.id);
                                }
                              }}
                              placeholder="Add a comment..."
                              aria-label="Add a comment on this milestone"
                              className="flex-1 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring/40 focus:outline-none"
                            />
                            <button
                              onClick={() => void handleComment(milestone.id)}
                              disabled={
                                submittingComment === milestone.id ||
                                !commentText[milestone.id]?.trim()
                              }
                              aria-label="Submit comment"
                              className="rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground/70 transition-colors disabled:opacity-30"
                            >
                              {submittingComment === milestone.id
                                ? "..."
                                : "Reply"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
