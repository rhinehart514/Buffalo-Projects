"use client";

import { useState } from "react";
import { toast } from "sonner";

import type { BuilderItem, PodItem } from "../types";

import { getIdToken } from "@/lib/getIdToken";

interface PodsPanelProps {
  pods: PodItem[];
  builders: BuilderItem[];
  loading: boolean;
  onRefresh: () => void;
}

export function PodsPanel({
  pods,
  builders,
  loading,
  onRefresh,
}: PodsPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [podName, setPodName] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!podName.trim()) {
      return;
    }
    setCreating(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const { getAuth } = await import("firebase/auth");
      const uid = getAuth().currentUser?.uid;

      const res = await fetch("/api/admin/pods", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: podName.trim(),
          leadId: uid,
          memberIds: [],
        }),
      });

      if (res.ok) {
        setPodName("");
        setShowForm(false);
        onRefresh();
      }
    } catch (err) {
      console.error("Failed to operation:", err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const getMemberMilestoneProgress = (memberId: string) => {
    const builder = builders.find((b) => b.uid === memberId);
    return builder?.currentWeek ?? 0;
  };

  if (loading) {
    return (
      <div className="mt-8 py-10 text-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {pods.length} pod{pods.length === 1 ? "" : "s"}
        </p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
        >
          {showForm ? "Cancel" : "+ Create pod"}
        </button>
      </div>

      {showForm && (
        <div className="border border-border p-6 space-y-4">
          <input
            placeholder="Pod name"
            value={podName}
            onChange={(e) => setPodName(e.target.value)}
            className="w-full border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
          />
          <button
            onClick={() => void handleCreate()}
            disabled={!podName.trim() || creating}
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30"
          >
            {creating ? "Creating..." : "Create"}
          </button>
        </div>
      )}

      {pods.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">No pods yet.</p>
      ) : (
        <div className="space-y-4">
          {pods.map((pod) => (
            <div key={pod.id} className="border border-border p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">
                    {pod.name}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {pod.memberIds.length} member
                    {pod.memberIds.length === 1 ? "" : "s"}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {pod.cohort}
                </span>
              </div>

              {pod.memberIds.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {pod.memberIds.map((memberId) => {
                    const member = builders.find((b) => b.uid === memberId);
                    const week = getMemberMilestoneProgress(memberId);
                    return (
                      <div
                        key={memberId}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-foreground/70">
                            {member?.name ?? memberId}
                          </span>
                          {member?.track && (
                            <span className="text-[10px] text-[#3B82F6]">
                              {member.track}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((w) => (
                            <div
                              key={w}
                              className={`h-2 w-4 ${
                                w <= week ? "bg-[#3B82F6]" : "bg-secondary"
                              }`}
                            />
                          ))}
                          <span className="ml-2 text-[10px] text-muted-foreground">
                            {week}/5
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 text-xs text-foreground/30">
                  No members assigned yet.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
