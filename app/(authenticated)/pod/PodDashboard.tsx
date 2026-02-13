/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-floating-promises */
"use client";

import { useEffect, useState, useCallback } from "react";

import MemberCard from "./MemberCard";
import SubmissionReview from "./SubmissionReview";

import { useAuthStore } from "@/stores/authStore";
import type { Pod, Builder, Submission, Stage } from "@/types/accelerator";
import { STAGE_ORDER, STAGE_META } from "@/types/accelerator";

// ── Types for API responses ─────────────────────────────────────────

interface PodWithMembers extends Pod {
  members: Builder[];
}

// ── Component ───────────────────────────────────────────────────────

export default function PodDashboard() {
  const user = useAuthStore((s) => s.user);

  const [pod, setPod] = useState<PodWithMembers | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Derived
  const isLead = pod?.leadId === user?.uid;
  const memberMap = new Map(
    pod?.members.map((m) => [m.uid, m]) ?? [],
  );

  // ── Fetch data ──────────────────────────────────────────────────

  const fetchPod = useCallback(async () => {
    if (!user?.uid) {return;}
    try {
      setLoading(true);
      // Get builder to find their podId, then fetch pod
      const builderRes = await fetch(`/api/builders/${user.uid}`);
      if (!builderRes.ok) {throw new Error("Failed to load builder profile");}
      const builder: Builder = await builderRes.json();

      const [podRes, subRes] = await Promise.all([
        fetch(`/api/pods/${builder.podId}`),
        fetch(`/api/submissions?podId=${builder.podId}`),
      ]);

      if (!podRes.ok) {throw new Error("Failed to load pod");}
      const podData: PodWithMembers = await podRes.json();
      setPod(podData);

      if (subRes.ok) {
        const subData: Submission[] = await subRes.json();
        setSubmissions(subData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    fetchPod();
  }, [fetchPod]);

  // ── Actions ─────────────────────────────────────────────────────

  const handleApprove = async (builderId: string, stage: Stage) => {
    await fetch(`/api/stages/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ builderId, stage, approvedBy: user?.uid }),
    });
    fetchPod();
  };

  const handleReject = async (submissionId: string) => {
    await fetch(`/api/submissions/${submissionId}/reject`, { method: "POST" });
    fetchPod();
  };

  // ── Stage progress aggregation ─────────────────────────────────

  const stageDistribution = STAGE_ORDER.map((stage) => {
    const count =
      pod?.members.filter((m) => m.currentStage === stage).length ?? 0;
    return { stage, label: STAGE_META[stage].label, count };
  });

  // ── Render ──────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="font-mono text-xs text-white/30 animate-pulse">
          loading pod...
        </span>
      </div>
    );
  }

  if (error || !pod) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="font-mono text-xs text-red-400">
          {error ?? "Pod not found"}
        </span>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="mb-10">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#3B82F6]">
          pod
        </span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
          {pod.name}
        </h1>
        <p className="mt-1 font-mono text-xs text-white/40">
          {pod.members.length} members · {pod.cohort}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* ── Left column: Members + Progress ──────────────────── */}
        <div className="lg:col-span-1 space-y-8">
          {/* Members */}
          <section>
            <h2 className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              members
            </h2>
            <div className="border border-white/5">
              {pod.members.map((member) => (
                <MemberCard
                  key={member.uid}
                  member={member}
                  isLead={member.uid === pod.leadId}
                />
              ))}
            </div>
          </section>

          {/* Stage Progress Overview */}
          <section>
            <h2 className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              progress
            </h2>
            <div className="space-y-1">
              {stageDistribution.map(({ stage, label, count }) => (
                <div
                  key={stage}
                  className="flex items-center justify-between px-2 py-1.5"
                >
                  <span className="font-mono text-xs text-white/50">
                    {label}
                  </span>
                  {count > 0 ? (
                    <div className="flex items-center gap-2">
                      <div
                        className="h-1.5 bg-[#3B82F6]"
                        style={{
                          width: `${Math.max(
                            8,
                            (count / pod.members.length) * 60,
                          )}px`,
                        }}
                      />
                      <span className="font-mono text-[10px] text-[#3B82F6]">
                        {count}
                      </span>
                    </div>
                  ) : (
                    <span className="font-mono text-[10px] text-white/10">
                      0
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* ── Right column: Activity + Reviews ─────────────────── */}
        <div className="lg:col-span-2 space-y-8">
          {/* Activity Feed */}
          <section>
            <h2 className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              recent activity
            </h2>
            {submissions.length === 0 ? (
              <p className="font-mono text-xs text-white/20 py-8 text-center">
                no submissions yet
              </p>
            ) : (
              <div className="space-y-px">
                {submissions.slice(0, 10).map((sub) => {
                  const author = memberMap.get(sub.builderId);
                  const time = new Date(sub.createdAt).toLocaleDateString(
                    "en-US",
                    { month: "short", day: "numeric" },
                  );
                  return (
                    <div
                      key={sub.id}
                      className="flex items-start gap-3 border-b border-white/5 px-3 py-3"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 font-mono text-[10px] text-white/40">
                        {author?.name.charAt(0).toUpperCase() ?? "?"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-white">
                            {author?.name ?? "Unknown"}
                          </span>
                          <span className="font-mono text-[10px] text-white/20">
                            {time}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm text-white/50 truncate">
                          {sub.title}
                        </p>
                        <span className="font-mono text-[10px] text-white/20">
                          {STAGE_META[sub.stage]?.label ?? sub.stage} ·{" "}
                          {sub.type}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pod Lead: Submission Reviews */}
          {isLead && (
            <section>
              <h2 className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#3B82F6]">
                review submissions
              </h2>
              {submissions.length === 0 ? (
                <p className="font-mono text-xs text-white/20 py-8 text-center">
                  nothing to review
                </p>
              ) : (
                <div className="space-y-3">
                  {submissions.map((sub) => (
                    <SubmissionReview
                      key={sub.id}
                      submission={sub}
                      builderName={
                        memberMap.get(sub.builderId)?.name ?? "Unknown"
                      }
                      onApprove={handleApprove}
                      onReject={handleReject}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
