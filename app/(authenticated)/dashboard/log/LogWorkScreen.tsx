"use client";

import { IconPlus } from "@tabler/icons-react";
import Link from "next/link";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

import { ActivityFeed } from "../components/ActivityFeed";

import { PageShell } from "@/components/page-shell";
import { useAuthStore } from "@/stores/authStore";
import type { WorkEntry } from "@/types/accelerator";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

export function LogWorkScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasGithub, setHasGithub] = useState(false);
  const [connectingGithub, setConnectingGithub] = useState(false);

  // Manual entry input
  const [newTitle, setNewTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Fetch work entries
  const fetchEntries = useCallback(async () => {
    const token = await getIdToken();
    if (!token) {
      return;
    }

    const [entriesRes, builderRes] = await Promise.all([
      fetch("/api/builder/work-entries?limit=100", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch("/api/builder", {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    if (entriesRes.ok) {
      const data = (await entriesRes.json()) as { entries: WorkEntry[] };
      setEntries(data.entries ?? []);
    }
    if (builderRes.ok) {
      const data = (await builderRes.json()) as {
        builder: { githubUsername?: string } | null;
      };
      setHasGithub(!!data.builder?.githubUsername);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setLoading(false);
      return;
    }
    void fetchEntries();
  }, [user, authLoading, fetchEntries]);

  // Add manual entry
  const handleAddEntry = useCallback(async () => {
    if (!newTitle.trim()) {
      return;
    }
    setSubmitting(true);
    const token = await getIdToken();
    if (!token) {
      setSubmitting(false);
      return;
    }

    const res = await fetch("/api/builder/work-entries", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title: newTitle.trim() }),
    });

    if (res.ok) {
      const data = (await res.json()) as { entry: WorkEntry };
      setEntries((prev) => [data.entry, ...prev]);
      setNewTitle("");
      toast.success("Entry added");
    } else {
      toast.error("Failed to add entry");
    }
    setSubmitting(false);
  }, [newTitle]);

  // Update entry (annotation or visibility)
  const handleUpdate = useCallback(
    async (
      entryId: string,
      data: { annotation?: string; visibility?: "public" | "private" },
    ) => {
      const token = await getIdToken();
      if (!token) {
        return;
      }

      const res = await fetch(`/api/builder/work-entries/${entryId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        setEntries((prev) =>
          prev.map((e) => (e.id === entryId ? { ...e, ...data } : e)),
        );
      } else {
        toast.error("Failed to update entry");
      }
    },
    [],
  );

  // Connect GitHub
  const handleConnectGithub = useCallback(() => {
    setConnectingGithub(true);
    getIdToken()
      .then(async (token) => {
        if (!token) {
          setConnectingGithub(false);
          return;
        }
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error("Could not connect GitHub");
        setConnectingGithub(false);
      })
      .catch(() => {
        toast.error("Connection failed");
        setConnectingGithub(false);
      });
  }, []);

  // ── Not signed in ──────────────────────────────────────────────
  if (!authLoading && !user) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You need to be signed in to view your activity.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  // ── Loading ────────────────────────────────────────────────────
  if (loading) {
    return (
      <PageShell title="Activity" maxWidth="3xl">
        <div className="space-y-4">
          <div className="h-12 animate-pulse rounded-xl bg-input" />
          <div className="h-64 animate-pulse rounded-xl bg-input" />
        </div>
      </PageShell>
    );
  }

  const subtitle =
    entries.length === 0
      ? "Start logging what you build."
      : `${entries.length} entr${entries.length !== 1 ? "ies" : "y"} logged`;

  return (
    <PageShell title="Activity" subtitle={subtitle} maxWidth="3xl">
      <div className="space-y-8">
        {/* ── Add entry input ─────────────────────────────────────── */}
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="What did you ship?"
            className="flex-1 rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary transition-colors"
            maxLength={200}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !submitting) {
                void handleAddEntry();
              }
            }}
          />
          <button
            onClick={() => void handleAddEntry()}
            disabled={submitting || !newTitle.trim()}
            className="flex items-center gap-1.5 rounded-xl bg-primary/10 border border-primary/20 px-4 py-3 text-sm text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
          >
            <IconPlus size={16} />
            Add
          </button>
        </div>

        {/* ── Activity feed ───────────────────────────────────────── */}
        <ActivityFeed
          entries={entries}
          onUpdate={handleUpdate}
          hasGithub={hasGithub}
          onConnectGithub={handleConnectGithub}
          connectingGithub={connectingGithub}
        />
      </div>
    </PageShell>
  );
}
