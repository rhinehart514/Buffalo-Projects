"use client";

import { IconPlus } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";

import { ActivityFeed } from "../components/ActivityFeed";
import { ActivityStreak } from "../components/ActivityStreak";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, scaleHover, staggerItem } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";
import type { WorkEntry, WorkEntrySource } from "@/types/accelerator";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

const SOURCE_FILTERS: { label: string; value: "all" | WorkEntrySource }[] = [
  { label: "All", value: "all" },
  { label: "GitHub", value: "github_commit" },
  { label: "Releases", value: "github_release" },
  { label: "Reviews", value: "gbp_review" },
  { label: "LinkedIn", value: "linkedin_import" },
  { label: "Manual", value: "manual" },
];

export function LogWorkScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasGithub, setHasGithub] = useState(false);
  const [connectingGithub, setConnectingGithub] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<"all" | WorkEntrySource>(
    "all",
  );

  const [newTitle, setNewTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchEntries = useCallback(async () => {
    const token = await getIdToken();
    if (!token) {
      setLoading(false);
      return;
    }

    try {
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
      } else {
        toast.error("Couldn\u2019t load activity entries.");
      }
      if (builderRes.ok) {
        const data = (await builderRes.json()) as {
          builder: { githubUsername?: string } | null;
        };
        setHasGithub(!!data.builder?.githubUsername);
      }
    } catch {
      toast.error("Failed to load activity. Check your connection.");
    } finally {
      setLoading(false);
    }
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

  const handleAddEntry = useCallback(async () => {
    if (!newTitle.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required to add entries.");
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
        const errData = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(errData?.error ?? "Failed to add entry. Try again.");
      }
    } catch {
      toast.error("Network error. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }, [newTitle]);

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

  const filteredEntries = useMemo(
    () =>
      sourceFilter === "all"
        ? entries
        : entries.filter((e) => e.source === sourceFilter),
    [entries, sourceFilter],
  );

  const currentStreak = useMemo(() => {
    const today = new Date();
    const days = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (29 - i));
      return d.toISOString().slice(0, 10);
    });
    const dateSet = new Set(entries.map((e) => e.dateKey));
    let streak = 0;
    for (const day of [...days].reverse()) {
      if (dateSet.has(day)) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }, [entries]);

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
      : `${entries.length} entr${entries.length !== 1 ? "ies" : "y"} logged${currentStreak > 0 ? ` \u00b7 ${currentStreak}-day streak` : ""}`;

  return (
    <PageShell title="Activity" subtitle={subtitle} maxWidth="3xl">
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="space-y-8"
      >
        <m.div variants={staggerItem}>
          <ActivityStreak workEntries={entries} />
        </m.div>

        <m.div variants={staggerItem} className="flex items-center gap-3">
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
          <m.button
            onClick={() => void handleAddEntry()}
            disabled={submitting || !newTitle.trim()}
            {...scaleHover}
            className="flex items-center gap-1.5 rounded-xl bg-primary/10 border border-primary/20 px-4 py-3 text-sm text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
          >
            <IconPlus size={16} />
            Add
          </m.button>
        </m.div>

        <m.div variants={staggerItem}>
          {entries.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {SOURCE_FILTERS.filter(
                (f) =>
                  f.value === "all" ||
                  entries.some((e) => e.source === f.value),
              ).map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setSourceFilter(filter.value)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    sourceFilter === filter.value
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          )}
        </m.div>

        <m.div
          variants={staggerItem}
          className="border-l-2 border-border/50 pl-4 ml-1"
        >
          <ActivityFeed
            entries={filteredEntries}
            onUpdate={handleUpdate}
            hasGithub={hasGithub}
            onConnectGithub={handleConnectGithub}
            connectingGithub={connectingGithub}
          />
        </m.div>
      </m.div>
    </PageShell>
  );
}
