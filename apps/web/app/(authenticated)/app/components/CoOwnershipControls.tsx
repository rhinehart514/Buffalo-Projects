"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button, Input } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/domain";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  return (await getAuth().currentUser?.getIdToken()) ?? null;
}

/**
 * Per-owner co-ownership controls for a SHARED project. Renders nothing unless
 * the project actually has co-owners, so it's invisible for ordinary solo
 * projects. Each owner controls only their OWN page presence + contribution
 * blurb (the per-owner visibility rule) via the ownership endpoint — never
 * another owner's. Membership (add/remove co-owners) lives elsewhere.
 */
export function CoOwnershipControls({
  project,
  onSaved,
}: {
  project: Project;
  onSaved: () => void;
}) {
  const { user } = useAuthStore();
  const uid = user?.uid;
  const isCoOwned = (project.coOwnerIds?.length ?? 0) > 0;

  const [hidden, setHidden] = useState(
    uid ? (project.ownerPageHidden ?? []).includes(uid) : false,
  );
  const [contribution, setContribution] = useState(
    uid ? (project.ownerContributions?.[uid] ?? "") : "",
  );
  const [saving, setSaving] = useState(false);

  if (!isCoOwned || !uid) {
    return null;
  }

  const save = async () => {
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch(`/api/builder/projects/${project.id}/ownership`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ contribution, hidden }),
      });
      if (!res.ok) {
        toast.error("Could not save");
        return;
      }
      toast.success("Updated your co-ownership");
      onSaved();
    } catch {
      toast.error("Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-t border-border px-5 py-4">
      <p className="eyebrow mb-1">Your co-ownership</p>
      <p className="mb-3 text-[12px] text-foreground-secondary">
        This is a shared project. You control how it appears on your own record
        — hiding it here never affects your co-owners&apos; pages.
      </p>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setHidden((h) => !h)}
          aria-pressed={!hidden}
          className={`flex items-center justify-between rounded-control border px-3 py-2 text-[12px] font-medium transition-colors ${
            !hidden
              ? "border-success/50 bg-success/10 text-foreground"
              : "border-border text-foreground-secondary hover:border-border-hover"
          }`}
        >
          <span>Show on my record</span>
          <span>{hidden ? "Hidden" : "Shown"}</span>
        </button>
        <div>
          <label className="eyebrow mb-2 block">Your contribution</label>
          <Input
            type="text"
            value={contribution}
            maxLength={280}
            placeholder="e.g. Frontend + design"
            onChange={(e) => setContribution(e.target.value)}
          />
        </div>
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void save()}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save co-ownership"}
          </Button>
        </div>
      </div>
    </div>
  );
}
