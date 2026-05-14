"use client";

import { Check, Edit2, Loader2, Trash2, Wand2, X } from "lucide-react";
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";

// ── Types ───────────────────────────────────────────────────────────

interface CoachDraftOutput {
  shipped?: string;
  learned?: string;
  next?: string;
  content?: string;
  [key: string]: unknown;
}

interface CoachDraft {
  actionId: string;
  type: string;
  output: CoachDraftOutput;
  milestoneDraftId?: string;
  hallucinationFlag?: boolean;
  status: "pending" | "approved" | "rejected" | "edited";
  createdAt: string;
}

// ── Main Component ──────────────────────────────────────────────────

export function CoachDraftsPanel() {
  const [drafts, setDrafts] = useState<CoachDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Track which draft is being edited inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<{
    shipped: string;
    learned: string;
    next: string;
  }>({ shipped: "", learned: "", next: "" });

  // Track pending actions
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  // Track edit diff results
  const [editDiffResults, setEditDiffResults] = useState<
    Record<string, number>
  >({});

  // ── Fetch drafts ──────────────────────────────────────────────────

  const fetchDrafts = useCallback(async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        setLoading(false);
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/me/coach/drafts", {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (!res.ok) {
        throw new Error("Failed to fetch drafts");
      }

      const data = (await res.json()) as { drafts: CoachDraft[] };
      setDrafts(data.drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDrafts();
  }, [fetchDrafts]);

  // ── Actions ───────────────────────────────────────────────────────

  const handleApprove = useCallback(
    async (actionId: string) => {
      setPendingAction(actionId);
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }

        const idToken = await currentUser.getIdToken();
        const res = await fetch(
          `/api/builder/me/coach/drafts/${actionId}/approve`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${idToken}` },
          }
        );

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(data.error ?? "Failed to approve");
        }

        toast.success("Draft approved and published");
        setDrafts((prev) => prev.filter((d) => d.actionId !== actionId));
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to approve");
      } finally {
        setPendingAction(null);
      }
    },
    []
  );

  const handleReject = useCallback(
    async (actionId: string) => {
      setPendingAction(actionId);
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }

        const idToken = await currentUser.getIdToken();
        const res = await fetch(
          `/api/builder/me/coach/drafts/${actionId}/reject`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${idToken}` },
          }
        );

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(data.error ?? "Failed to reject");
        }

        toast.success("Draft rejected");
        setDrafts((prev) => prev.filter((d) => d.actionId !== actionId));
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to reject");
      } finally {
        setPendingAction(null);
      }
    },
    []
  );

  const startEditing = useCallback((draft: CoachDraft) => {
    setEditingId(draft.actionId);
    setEditValues({
      shipped: draft.output.shipped ?? "",
      learned: draft.output.learned ?? "",
      next: draft.output.next ?? "",
    });
  }, []);

  const cancelEditing = useCallback(() => {
    setEditingId(null);
    setEditValues({ shipped: "", learned: "", next: "" });
  }, []);

  const handleSaveEdit = useCallback(
    async (actionId: string) => {
      setPendingAction(actionId);
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }

        const idToken = await currentUser.getIdToken();
        const res = await fetch(
          `/api/builder/me/coach/drafts/${actionId}/edit`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              shipped: editValues.shipped,
              learned: editValues.learned,
              next: editValues.next,
            }),
          }
        );

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(data.error ?? "Failed to save edit");
        }

        // Calculate approximate edit diff for display
        const draft = drafts.find((d) => d.actionId === actionId);
        if (draft) {
          const original =
            (draft.output.shipped ?? "") +
            (draft.output.learned ?? "") +
            (draft.output.next ?? "");
          const edited =
            editValues.shipped + editValues.learned + editValues.next;
          const maxLen = Math.max(original.length, edited.length);
          let diffs = 0;
          for (let i = 0; i < Math.min(original.length, edited.length); i++) {
            if (original[i] !== edited[i]) {
              diffs++;
            }
          }
          diffs += Math.abs(original.length - edited.length);
          const pct = maxLen > 0 ? Math.round((diffs / maxLen) * 100) : 0;
          setEditDiffResults((prev) => ({ ...prev, [actionId]: pct }));
        }

        toast.success("Draft edited and published");
        setDrafts((prev) => prev.filter((d) => d.actionId !== actionId));
        cancelEditing();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save");
      } finally {
        setPendingAction(null);
      }
    },
    [drafts, editValues, cancelEditing]
  );

  // ── Render ────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <Loader2 size={18} className="animate-spin text-[#5C6078]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-6 text-center text-[13px] text-[#5C6078]">{error}</div>
    );
  }

  if (drafts.length === 0) {
    return null; // Don't show panel if no pending drafts
  }

  return (
    <div className="rounded-[20px] border border-dashed border-[#3B82F640] bg-[#3B82F608] p-5 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(59,130,246,0.05)]">
      <div className="mb-4 flex items-center gap-2">
        <Wand2 size={15} strokeWidth={1.5} className="text-[#3B82F6]" />
        <h2 className="text-[14px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
          Coach Drafts
        </h2>
        <span className="ml-auto rounded-full bg-[#3B82F620] px-2 py-0.5 text-[11px] font-medium text-[#3B82F6]">
          {drafts.length} pending
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {drafts.map((draft) => (
          <DraftCard
            key={draft.actionId}
            draft={draft}
            isEditing={editingId === draft.actionId}
            editValues={editValues}
            setEditValues={setEditValues}
            isPending={pendingAction === draft.actionId}
            editDiffPct={editDiffResults[draft.actionId]}
            onApprove={() => handleApprove(draft.actionId)}
            onReject={() => handleReject(draft.actionId)}
            onStartEdit={() => startEditing(draft)}
            onCancelEdit={cancelEditing}
            onSaveEdit={() => handleSaveEdit(draft.actionId)}
          />
        ))}
      </div>
    </div>
  );
}

// ── Draft Card ──────────────────────────────────────────────────────

interface DraftCardProps {
  draft: CoachDraft;
  isEditing: boolean;
  editValues: { shipped: string; learned: string; next: string };
  setEditValues: Dispatch<
    SetStateAction<{ shipped: string; learned: string; next: string }>
  >;
  isPending: boolean;
  editDiffPct?: number;
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => Promise<void>;
}

function DraftCard({
  draft,
  isEditing,
  editValues,
  setEditValues,
  isPending,
  editDiffPct,
  onApprove,
  onReject,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
}: DraftCardProps) {
  const typeLabel =
    draft.type === "draftWeeklySummary"
      ? "Weekly Milestone"
      : draft.type === "draftPitch"
        ? "Pitch"
        : draft.type === "draftDemoScript"
          ? "Demo Script"
          : draft.type;

  const createdAt = new Date(draft.createdAt);
  const timeAgo = getRelativeTime(createdAt);

  return (
    <div className="rounded-[14px] border border-[#FFFFFF0A] bg-[#FFFFFF05] p-4">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#FFFFFF0A] px-2 py-0.5 text-[11px] font-medium text-[#8B8FA5]">
            {typeLabel}
          </span>
          {draft.hallucinationFlag && (
            <span className="rounded-md bg-[#f59e0b20] px-2 py-0.5 text-[11px] font-medium text-[#f59e0b]">
              Review closely
            </span>
          )}
        </div>
        <span className="text-[11px] text-[#5C6078]">{timeAgo}</span>
      </div>

      {/* Content */}
      {isEditing ? (
        <div className="flex flex-col gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#5C6078]">
              Shipped
            </label>
            <textarea
              value={editValues.shipped}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, shipped: e.target.value }))
              }
              className="w-full resize-none rounded-[10px] border border-[#FFFFFF14] bg-[#FFFFFF08] px-3 py-2 text-[13px] text-[#EAEDF3] placeholder-[#5C6078] focus:border-[#3B82F6] focus:outline-none"
              rows={2}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#5C6078]">
              Learned
            </label>
            <textarea
              value={editValues.learned}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, learned: e.target.value }))
              }
              className="w-full resize-none rounded-[10px] border border-[#FFFFFF14] bg-[#FFFFFF08] px-3 py-2 text-[13px] text-[#EAEDF3] placeholder-[#5C6078] focus:border-[#3B82F6] focus:outline-none"
              rows={2}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#5C6078]">
              Next
            </label>
            <textarea
              value={editValues.next}
              onChange={(e) =>
                setEditValues((v) => ({ ...v, next: e.target.value }))
              }
              className="w-full resize-none rounded-[10px] border border-[#FFFFFF14] bg-[#FFFFFF08] px-3 py-2 text-[13px] text-[#EAEDF3] placeholder-[#5C6078] focus:border-[#3B82F6] focus:outline-none"
              rows={2}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {draft.output.shipped && (
            <div>
              <span className="text-[11px] font-medium text-[#5C6078]">
                Shipped:{" "}
              </span>
              <span className="text-[13px] text-[#EAEDF3]">
                {draft.output.shipped}
              </span>
            </div>
          )}
          {draft.output.learned && (
            <div>
              <span className="text-[11px] font-medium text-[#5C6078]">
                Learned:{" "}
              </span>
              <span className="text-[13px] text-[#EAEDF3]">
                {draft.output.learned}
              </span>
            </div>
          )}
          {draft.output.next && (
            <div>
              <span className="text-[11px] font-medium text-[#5C6078]">
                Next:{" "}
              </span>
              <span className="text-[13px] text-[#EAEDF3]">
                {draft.output.next}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Edit diff result */}
      {editDiffPct !== undefined && (
        <div className="mt-2 text-[11px] text-[#5C6078]">
          Edited {editDiffPct}% from AI draft
        </div>
      )}

      {/* Actions */}
      <div className="mt-3 flex items-center gap-2">
        {isEditing ? (
          <>
            <button
              onClick={() => void onSaveEdit()}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#22c55e20] px-3 py-1.5 text-[12px] font-medium text-[#22c55e] transition-colors hover:bg-[#22c55e30] disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Check size={13} strokeWidth={1.5} />
              )}
              Save & Publish
            </button>
            <button
              onClick={onCancelEdit}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#FFFFFF0A] px-3 py-1.5 text-[12px] font-medium text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF14] disabled:opacity-50"
            >
              <X size={13} strokeWidth={1.5} />
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => void onApprove()}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#22c55e20] px-3 py-1.5 text-[12px] font-medium text-[#22c55e] transition-colors hover:bg-[#22c55e30] disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Check size={13} strokeWidth={1.5} />
              )}
              Approve
            </button>
            <button
              onClick={onStartEdit}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#FFFFFF0A] px-3 py-1.5 text-[12px] font-medium text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF14] disabled:opacity-50"
            >
              <Edit2 size={13} strokeWidth={1.5} />
              Edit
            </button>
            <button
              onClick={() => void onReject()}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#ef444420] px-3 py-1.5 text-[12px] font-medium text-[#ef4444] transition-colors hover:bg-[#ef444430] disabled:opacity-50"
            >
              <Trash2 size={13} strokeWidth={1.5} />
              Reject
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Helpers ─────────────────────────────────────────────────────────

function getRelativeTime(date: Date): string {
  const diff = Date.now() - date.getTime();
  const min = Math.floor(diff / 60000);
  const hr = Math.floor(diff / 3600000);
  const day = Math.floor(diff / 86400000);

  if (min < 1) {
    return "just now";
  }
  if (min < 60) {
    return `${min}m ago`;
  }
  if (hr < 24) {
    return `${hr}h ago`;
  }
  if (day === 1) {
    return "yesterday";
  }
  if (day < 7) {
    return `${day}d ago`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
