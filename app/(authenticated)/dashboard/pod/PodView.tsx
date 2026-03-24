"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  Comment,
  Pod,
  WeeklyMilestone,
  Week,
} from "@/types/accelerator";

export function PodView() {
  const { user, loading: authLoading } = useAuthStore();
  const [pod, setPod] = useState<Pod | null>(null);
  const [members, setMembers] = useState<Builder[]>([]);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<string | null>(
    null,
  );
  const [lastSeenTs, setLastSeenTs] = useState<number>(0);

  const currentWeek = useMemo(() => {
    if (!user) {
      return 1 as Week;
    }
    const me = members.find((m) => m.uid === user.uid);
    if (me?.currentWeek) {
      return me.currentWeek;
    }
    const weeks = milestones.map((m) => m.week);
    return weeks.length > 0 ? (Math.max(...weeks) as Week) : (1 as Week);
  }, [members, milestones, user]);

  const fetchPod = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/pod", {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: controller.signal,
      });

      if (!res.ok) {
        toast.error("Something went wrong loading your pod.");
        setLoading(false);
        return;
      }

      const data = (await res.json()) as {
        pod: Pod | null;
        members: Builder[];
        milestones: WeeklyMilestone[];
      };

      setPod(data.pod);
      setMembers(data.members);
      setMilestones(data.milestones);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Pod took too long to load. Please try again.");
      } else {
        toast.error("Couldn\u2019t load your pod. Please try again.");
      }
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }
    void fetchPod();
  }, [user, authLoading, fetchPod]);

  // Read last-seen timestamp from localStorage on mount
  useEffect(() => {
    if (!pod) {
      return;
    }
    const key = `buffalo-pod-seen-${pod.id}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      setLastSeenTs(Number(stored));
    }
    // Update last-seen after 3 seconds on page
    const timer = setTimeout(() => {
      const now = Date.now();
      localStorage.setItem(key, String(now));
      // Clear the new-comments count shown on the dashboard
      localStorage.setItem("buffalo-pod-new-comments", "0");
      setLastSeenTs(now);
    }, 3000);
    return () => clearTimeout(timer);
  }, [pod]);

  // Sync total new-comment count to localStorage for dashboard badge
  useEffect(() => {
    if (!pod || !lastSeenTs || milestones.length === 0) {
      return;
    }
    let total = 0;
    for (const m of milestones) {
      if (!m.comments) {
        continue;
      }
      for (const c of m.comments) {
        if (!c.createdAt) {
          continue;
        }
        const ts =
          c.createdAt instanceof Date
            ? c.createdAt.getTime()
            : new Date(String(c.createdAt)).getTime();
        if (!isNaN(ts) && ts > lastSeenTs) {
          total++;
        }
      }
    }
    localStorage.setItem("buffalo-pod-new-comments", String(total));
  }, [pod, milestones, lastSeenTs]);

  const handleComment = useCallback(
    async (submissionId: string) => {
      const text = commentText[submissionId]?.trim();
      if (!text || !user) {
        return;
      }

      const optimisticComment: Comment = {
        authorId: user.uid,
        authorName: user.displayName ?? user.email ?? "You",
        text,
        createdAt: new Date().toISOString(),
      };

      setMilestones((prev) =>
        prev.map((m) =>
          m.id === submissionId
            ? { ...m, comments: [...m.comments, optimisticComment] }
            : m,
        ),
      );
      setCommentText((prev) => ({ ...prev, [submissionId]: "" }));
      setSubmittingComment(submissionId);

      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          throw new Error("Not signed in");
        }

        const idToken = await currentUser.getIdToken();
        const res = await fetch("/api/pod/comments", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ submissionId, text }),
        });

        if (!res.ok) {
          throw new Error("Failed");
        }
      } catch {
        setMilestones((prev) =>
          prev.map((m) =>
            m.id === submissionId
              ? {
                  ...m,
                  comments: m.comments.filter((c) => c !== optimisticComment),
                }
              : m,
          ),
        );
        setCommentText((prev) => ({ ...prev, [submissionId]: text }));
        toast.error("Couldn't post your comment. Please try again.");
      } finally {
        setSubmittingComment(null);
      }
    },
    [commentText, user],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  if (!pod) {
    return (
      <div className="flex items-center justify-center px-6 py-32 text-foreground">
        <div className="max-w-sm text-center">
          <h1 className="text-2xl font-bold text-foreground">No pod yet</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Your pod hasn&apos;t been assigned yet. Pods are matched when the
            next cohort begins.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <Link
              href="/apply"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:bg-primary-hover transition-all"
            >
              Join the next cohort →
            </Link>
            <Link
              href="/dashboard"
              className="text-sm text-muted-foreground hover:text-foreground/70 transition-colors"
            >
              ← Back to dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const getNewCommentCount = (milestone: WeeklyMilestone): number => {
    if (!lastSeenTs || !milestone.comments) {
      return 0;
    }
    return milestone.comments.filter((c) => {
      if (!c.createdAt) {
        return false;
      }
      const ts =
        c.createdAt instanceof Date
          ? c.createdAt.getTime()
          : new Date(String(c.createdAt)).getTime();
      return !isNaN(ts) && ts > lastSeenTs;
    }).length;
  };

  const milestonesByWeek = milestones.reduce(
    (acc, m) => {
      const key = m.week;
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(m);
      return acc;
    },
    {} as Record<number, WeeklyMilestone[]>,
  );

  const memberMap = new Map(members.map((m) => [m.uid, m]));

  return (
    <div className="text-foreground selection:bg-primary/20">
      <div className="px-6 md:px-12 lg:px-20 py-12 md:py-16 max-w-3xl space-y-10">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
        >
          ← Dashboard
        </Link>

        <div>
          <p className="text-xs font-mono text-primary/70 uppercase tracking-wider mb-2">
            Your Pod
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            {pod.name}
          </h1>
          {(() => {
            const submittedCount = members.filter((member) =>
              milestones.some(
                (m) => m.builderId === member.uid && m.week === currentWeek,
              ),
            ).length;
            const totalCount = members.length;
            const allSubmitted =
              submittedCount === totalCount && totalCount > 0;

            return (
              <p
                className={`mt-2 text-sm ${
                  allSubmitted ? "text-success" : "text-muted-foreground"
                }`}
              >
                {allSubmitted
                  ? `All members submitted this week \u2713`
                  : `${submittedCount} of ${totalCount} submitted this week`}
              </p>
            );
          })()}
        </div>

        <div className="space-y-3">
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
            Members
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {members.map((member) => (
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
            ))}
          </div>
        </div>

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
                                    } catch {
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
                                    } catch {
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
                                  onClick={() =>
                                    void handleComment(milestone.id)
                                  }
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
      </div>
    </div>
  );
}
