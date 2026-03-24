"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import type { Comment, Week, WeeklyMilestone } from "@/types/accelerator";

import { MemberCards } from "./components/MemberCards";
import { MilestonesSection } from "./components/MilestonesSection";
import { useFetchPod } from "./hooks/useFetchPod";

export function PodView() {
  const { user, pod, members, milestones, setMilestones, loading } =
    useFetchPod();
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
    [commentText, user, setMilestones],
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
              href="/signup"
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

        <MemberCards
          members={members}
          milestones={milestones}
          currentWeek={currentWeek}
          currentUserId={user?.uid ?? ""}
        />

        <MilestonesSection
          milestonesByWeek={milestonesByWeek}
          memberMap={memberMap}
          currentWeek={currentWeek}
          getNewCommentCount={getNewCommentCount}
          commentText={commentText}
          setCommentText={setCommentText}
          handleComment={handleComment}
          submittingComment={submittingComment}
        />
      </div>
    </div>
  );
}
