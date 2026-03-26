"use client";

import { useCallback, useState } from "react";
import { IconCheck } from "@tabler/icons-react";
import { toast } from "sonner";

import { PageShell } from "@/components/page-shell";
import { useAuthStore } from "@/stores/authStore";

const INTEREST_OPTIONS = [
  { id: "internship", label: "Internships" },
  { id: "job", label: "Jobs" },
  { id: "grant", label: "Grants" },
  { id: "mentorship", label: "Mentorship" },
  { id: "event", label: "Events" },
  { id: "collaboration", label: "Collaborations" },
  { id: "resource", label: "Resources" },
] as const;

export default function DashboardOpportunities() {
  const { user } = useAuthStore();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleInterest = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setSaved(false);
  }, []);

  const handleSavePreferences = useCallback(async () => {
    if (selected.size === 0) {
      toast.error("Select at least one type.");
      return;
    }

    setSaving(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You need to be signed in.");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ seekingTypes: Array.from(selected) }),
      });

      if (!res.ok) {
        toast.error("Couldn\u2019t save. Try again.");
        return;
      }

      setSaved(true);
      toast.success("Preferences saved.");
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }, [selected]);

  return (
    <PageShell
      title="Opportunities"
      subtitle="Not live yet. Tell us what you want to see."
      maxWidth="2xl"
    >
      {/* ── Interest picker ── */}
      <div className="mb-8">
        <p className="text-xs text-muted-foreground mb-4">
          Select the types of opportunities you care about. When we launch
          this board, your proof page tags will determine what shows up.
        </p>

        <div className="flex flex-wrap gap-2">
          {INTEREST_OPTIONS.map((option) => {
            const isSelected = selected.has(option.id);
            return (
              <button
                key={option.id}
                onClick={() => toggleInterest(option.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-all ${
                  isSelected
                    ? "border-primary/30 bg-primary/10 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-foreground/15 hover:text-foreground"
                }`}
              >
                {isSelected && <IconCheck size={14} stroke={2.5} className="text-primary" />}
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Save ── */}
      <div className="space-y-3">
        <button
          onClick={() => void handleSavePreferences()}
          disabled={selected.size === 0 || saving || saved}
          className={`rounded-full px-6 py-2.5 text-sm font-medium transition-all disabled:cursor-not-allowed ${
            saved
              ? "bg-primary/10 text-primary border border-primary/20"
              : selected.size > 0
                ? "bg-primary text-primary-foreground hover:brightness-110"
                : "bg-secondary text-muted-foreground border border-border"
          }`}
        >
          {saving
            ? "Saving..."
            : saved
              ? "Saved"
              : "Save preferences"}
        </button>

        {saved && (
          <p className="text-xs text-muted-foreground">
            We&apos;ll email{" "}
            <span className="text-foreground">{user?.email}</span> when
            the board goes live.
          </p>
        )}
      </div>
    </PageShell>
  );
}
