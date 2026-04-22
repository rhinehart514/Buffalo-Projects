"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import type { OpportunityItem } from "../types";

import { getIdToken } from "@/lib/getIdToken";
import { logger } from "@/utils/logger";

export function OpportunitiesPanel() {
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    organization: "",
    type: "internship",
    tags: "",
    deadline: "",
    link: "",
  });

  const fetchOpportunities = async () => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch("/api/admin/opportunities", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { opportunities: OpportunityItem[] };
        setOpportunities(data.opportunities ?? []);
      }
    } catch (err) {
      logger.error("Failed to getIdToken:", err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchOpportunities();
  }, []);

  const handleCreate = async () => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch("/api/admin/opportunities", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          tags: form.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          deadline: form.deadline || undefined,
        }),
      });

      if (res.ok) {
        setForm({
          title: "",
          description: "",
          organization: "",
          type: "internship",
          tags: "",
          deadline: "",
          link: "",
        });
        setShowForm(false);
        await fetchOpportunities();
      }
    } catch (err) {
      logger.error("Failed to fetchOpportunities:", err);
      toast.error("Something went wrong. Please try again.");
    }
  };

  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      toast("Delete this opportunity? Click again to confirm.");
      return;
    }
    setPendingDelete(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      await fetch(`/api/admin/opportunities/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      await fetchOpportunities();
    } catch (err) {
      logger.error("Failed to getIdToken:", err);
      toast.error("Something went wrong. Please try again.");
    }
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
          {opportunities.length} opportunit
          {opportunities.length === 1 ? "y" : "ies"}
        </p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
        >
          {showForm ? "Cancel" : "+ Add opportunity"}
        </button>
      </div>

      {showForm && (
        <div className="border border-border p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <input
              placeholder="Title"
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Organization"
              value={form.organization}
              onChange={(e) =>
                setForm((f) => ({ ...f, organization: e.target.value }))
              }
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground"
            >
              {[
                "internship",
                "job",
                "grant",
                "mentorship",
                "event",
                "resource",
                "collaboration",
              ].map((t) => (
                <option key={t} value={t} className="bg-background">
                  {t}
                </option>
              ))}
            </select>
            <textarea
              placeholder="Description"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
              rows={2}
            />
            <input
              placeholder="Tags (comma-separated)"
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Deadline (e.g. April 15)"
              value={form.deadline}
              onChange={(e) =>
                setForm((f) => ({ ...f, deadline: e.target.value }))
              }
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Link (https://...)"
              value={form.link}
              onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <button
            onClick={() => void handleCreate()}
            disabled={!form.title || !form.organization || !form.link}
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30"
          >
            Create
          </button>
        </div>
      )}

      <div className="space-y-3">
        {opportunities.map((opp) => (
          <div
            key={opp.id}
            className="flex items-start justify-between border border-border p-4"
          >
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-foreground">
                  {opp.title}
                </span>
                <span className="text-[10px] text-muted-foreground uppercase">
                  {opp.type}
                </span>
                {!opp.active && (
                  <span className="text-[10px] text-red-400">inactive</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {opp.organization}
                {opp.deadline ? ` \u00b7 Due ${opp.deadline}` : ""}
              </p>
              {opp.tags.length > 0 && (
                <div className="mt-1 flex gap-1">
                  {opp.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={() => void handleDelete(opp.id)}
              className={`text-xs transition-colors ml-4 ${pendingDelete === opp.id ? "text-red-400 font-medium" : "text-red-400/50 hover:text-red-400"}`}
            >
              {pendingDelete === opp.id ? "Confirm delete" : "Delete"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
