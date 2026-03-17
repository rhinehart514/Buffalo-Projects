"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  Pod,
  WeeklyMilestone,
  Week,
} from "@/types/accelerator";
import { WEEK_PROMPTS } from "@/types/accelerator";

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

  const fetchPod = useCallback(async () => {
    const { getAuth } = await import("firebase/auth");
    const currentUser = getAuth().currentUser;
    if (!currentUser) {
      return;
    }

    const idToken = await currentUser.getIdToken();
    const res = await fetch("/api/pod", {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = (await res.json()) as {
      pod: Pod | null;
      members: Builder[];
      milestones: WeeklyMilestone[];
    };

    setPod(data.pod);
    setMembers(data.members);
    setMilestones(data.milestones);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }
    void fetchPod();
  }, [user, authLoading, fetchPod]);

  const handleComment = useCallback(
    async (submissionId: string) => {
      const text = commentText[submissionId]?.trim();
      if (!text) {
        return;
      }

      setSubmittingComment(submissionId);
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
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

      if (res.ok) {
        setCommentText((prev) => ({ ...prev, [submissionId]: "" }));
        await fetchPod();
      }
      setSubmittingComment(null);
    },
    [commentText, fetchPod],
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  if (!pod) {
    return (
      <div className="min-h-screen bg-[#09090b] text-white">
        <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5">
          <Link
            href="/dashboard"
            className="text-sm text-white/30 hover:text-white/50 transition-colors"
          >
            ← Dashboard
          </Link>
        </nav>
        <div className="flex items-center justify-center px-6 py-32">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white">No pod yet</h1>
            <p className="mt-3 text-sm text-white/40">
              Your pod hasn&apos;t been assigned yet. Check back soon.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Group milestones by week, newest first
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
    <div className="min-h-screen bg-[#09090b] text-white selection:bg-blue-400/20">
      <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5 flex items-center justify-between">
        <Link
          href="/dashboard"
          className="text-sm text-white/30 hover:text-white/50 transition-colors"
        >
          ← Dashboard
        </Link>
        <span className="text-sm font-mono text-white/20">
          Buffalo Projects
        </span>
      </nav>

      <div className="px-6 md:px-12 lg:px-20 py-12 md:py-16 max-w-3xl space-y-10">
        {/* Pod header */}
        <div>
          <p className="text-xs font-mono text-blue-400/70 uppercase tracking-wider mb-2">
            Your Pod
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            {pod.name}
          </h1>
          <p className="mt-2 text-sm text-white/40">
            {members.length} member{members.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Members */}
        <div className="space-y-3">
          <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
            Members
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {members.map((member) => (
              <div
                key={member.uid}
                className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4"
              >
                <p className="text-sm font-medium text-white">
                  {member.name}
                </p>
                <p className="text-xs text-white/30 mt-0.5">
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
                            ? "bg-emerald-500/40"
                            : w <= member.currentWeek
                              ? "bg-blue-500/20"
                              : "bg-white/[0.04]"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Milestone feed */}
        <div className="space-y-3">
          <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
            Milestones
          </p>

          {Object.keys(milestonesByWeek).length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-6 text-center">
              <p className="text-sm text-white/30">
                No milestones submitted yet
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {([5, 4, 3, 2, 1] as Week[])
                .filter((w) => milestonesByWeek[w])
                .map((week) => (
                  <div key={week} className="space-y-3">
                    <p className="text-[10px] font-mono text-white/20 uppercase tracking-wider">
                      Week {week} —{" "}
                      {WEEK_PROMPTS[week].builder.title}
                    </p>
                    {milestonesByWeek[week]!.map((milestone) => {
                      const author = memberMap.get(milestone.builderId);
                      return (
                        <div
                          key={milestone.id}
                          className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 space-y-3"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-white">
                              {author?.name ?? "Unknown"}
                            </span>
                            <span className="text-[10px] text-white/20">
                              {author?.track === "operator"
                                ? "Operator"
                                : "Builder"}
                            </span>
                          </div>

                          <div className="space-y-2 text-sm">
                            <div>
                              <span className="text-[10px] font-medium text-white/30 uppercase">
                                Shipped:{" "}
                              </span>
                              <span className="text-white/60">
                                {milestone.shipped}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-medium text-white/30 uppercase">
                                Learned:{" "}
                              </span>
                              <span className="text-white/60">
                                {milestone.learned}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-medium text-white/30 uppercase">
                                Next:{" "}
                              </span>
                              <span className="text-white/60">
                                {milestone.next}
                              </span>
                            </div>
                          </div>

                          {/* Comments */}
                          {milestone.comments?.length > 0 && (
                            <div className="border-t border-white/[0.04] pt-3 space-y-2">
                              {milestone.comments.map((c, i) => (
                                <div key={i} className="text-xs">
                                  <span className="font-medium text-white/50">
                                    {c.authorName}
                                  </span>
                                  <span className="text-white/30">
                                    {" "}
                                    {c.text}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Comment input */}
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
                              className="flex-1 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-xs text-white placeholder:text-white/15 focus:border-blue-500/30 focus:outline-none"
                            />
                            <button
                              onClick={() => void handleComment(milestone.id)}
                              disabled={
                                submittingComment === milestone.id ||
                                !commentText[milestone.id]?.trim()
                              }
                              className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-xs text-white/30 hover:text-white/50 transition-colors disabled:opacity-30"
                            >
                              {submittingComment === milestone.id
                                ? "..."
                                : "Reply"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
