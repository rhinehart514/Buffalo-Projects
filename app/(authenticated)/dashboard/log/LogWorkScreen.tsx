"use client";

import {
  IconBrandGithub,
  IconSend,
  IconWorld,
  IconLock,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";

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
  { label: "Manual", value: "manual" },
];

const SOURCE_LABELS: Record<string, string> = {
  github_commit: "commit",
  github_release: "release",
  manual: "logged",
  gbp_review: "review",
  linkedin_import: "linkedin",
};

function groupEntriesByTime(entries: WorkEntry[]) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86400000)
    .toISOString()
    .slice(0, 10);

  const todayGroup = { label: "Today", entries: [] as WorkEntry[] };
  const yesterdayGroup = { label: "Yesterday", entries: [] as WorkEntry[] };
  const thisWeekGroup = { label: "This Week", entries: [] as WorkEntry[] };
  const earlierGroup = { label: "Earlier", entries: [] as WorkEntry[] };

  for (const entry of entries) {
    const dateKey = entry.dateKey;
    if (dateKey === today) {
      todayGroup.entries.push(entry);
    } else if (dateKey === yesterday) {
      yesterdayGroup.entries.push(entry);
    } else if (dateKey >= weekAgo) {
      thisWeekGroup.entries.push(entry);
    } else {
      earlierGroup.entries.push(entry);
    }
  }

  const groups = [todayGroup, yesterdayGroup, thisWeekGroup, earlierGroup];

  return groups.filter((g) => g.entries.length > 0);
}

export function LogWorkScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasGithub, setHasGithub] = useState(false);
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
      }
      if (builderRes.ok) {
        const data = (await builderRes.json()) as {
          builder: { githubUsername?: string } | null;
        };
        setHasGithub(!!data.builder?.githubUsername);
      }
    } catch {
      toast.error("Failed to load activity.");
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
        toast.error("Sign in required.");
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
        toast.success("Logged");
      } else {
        toast.error("Failed to add entry.");
      }
    } catch {
      toast.error("Network error.");
    } finally {
      setSubmitting(false);
    }
  }, [newTitle]);

  const filteredEntries = useMemo(
    () =>
      sourceFilter === "all"
        ? entries
        : entries.filter((e) => e.source === sourceFilter),
    [entries, sourceFilter],
  );

  const groupedEntries = useMemo(
    () => groupEntriesByTime(filteredEntries),
    [filteredEntries],
  );

  const streakDays = useMemo(() => {
    const dateSet = new Set(entries.map((e) => e.dateKey));
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 30; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      if (dateSet.has(key)) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }, [entries]);

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-foreground-secondary">
            You need to be signed in to view your activity.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-white"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background gradient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
        }}
      />

      {/* Radial glows */}
      <div
        className="absolute w-[700px] h-[400px] rounded-full opacity-50 pointer-events-none"
        style={{
          left: 150,
          top: 30,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute w-[600px] h-[400px] rounded-full opacity-35 pointer-events-none"
        style={{
          left: 600,
          top: 300,
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.06) 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute w-[500px] h-[400px] rounded-full opacity-30 pointer-events-none"
        style={{
          left: 400,
          top: 700,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.07) 0%, transparent 70%)",
        }}
      />

      {/* Main content */}
      <div className="relative z-10 max-w-2xl mx-auto px-6 py-12 md:px-8 md:py-16">
        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Activity
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {entries.length} entries
            {streakDays > 0 && ` · ${streakDays}-day streak`}
          </p>
        </m.div>

        {/* Quick Capture — Glass pill */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 rounded-2xl px-5 py-3 border bg-glass-fill border-glass-border backdrop-blur-xl">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="What did you ship?"
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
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
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary text-white disabled:opacity-30 transition-opacity"
            >
              <IconSend size={16} />
            </button>
          </div>
        </m.div>

        {/* Filters */}
        {entries.length > 0 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="flex items-center gap-2 mb-6 flex-wrap"
          >
            {SOURCE_FILTERS.filter(
              (f) =>
                f.value === "all" || entries.some((e) => e.source === f.value),
            ).map((filter) => (
              <button
                key={filter.value}
                onClick={() => setSourceFilter(filter.value)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition-all ${
                  sourceFilter === filter.value
                    ? "bg-primary text-white shadow-[0_0_12px_rgba(59,130,246,0.3)]"
                    : "bg-glass-fill text-foreground-secondary border border-glass-border hover:bg-glass-fill-elevated"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </m.div>
        )}

        {/* Loading */}
        {loading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl animate-pulse bg-glass-fill"
              />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && entries.length === 0 && (
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-16"
          >
            <p className="text-sm text-foreground-secondary">
              No activity yet.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Log what you shipped or connect GitHub to auto-sync.
            </p>
            {!hasGithub && (
              <Link
                href="/dashboard/integrations"
                className="inline-flex items-center gap-2 mt-4 text-xs text-primary hover:text-primary/80 transition-colors"
              >
                <IconBrandGithub size={14} />
                Connect GitHub
              </Link>
            )}
          </m.div>
        )}

        {/* Timeline */}
        {!loading && groupedEntries.length > 0 && (
          <div className="space-y-8">
            {groupedEntries.map((group, groupIdx) => (
              <m.div
                key={group.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + groupIdx * 0.05 }}
              >
                {/* Time label */}
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </span>
                  <div className="flex-1 h-px bg-glass-border" />
                </div>

                {/* Entries */}
                <div className="space-y-1 pl-3 border-l-2 border-glass-border">
                  {group.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="group flex items-start gap-3 py-2.5 px-3 -ml-3 rounded-xl hover:bg-glass-fill/50 transition-colors"
                    >
                      {/* Source indicator */}
                      <div className="shrink-0 mt-0.5">
                        {entry.source.startsWith("github") ? (
                          <IconBrandGithub
                            size={14}
                            className="text-muted-foreground"
                          />
                        ) : (
                          <div className="w-3.5 h-3.5 rounded-full bg-primary/20 border border-primary/30" />
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground leading-snug">
                          {entry.title}
                        </p>
                        {entry.annotation && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {entry.annotation}
                          </p>
                        )}
                      </div>

                      {/* Meta */}
                      <div className="shrink-0 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {entry.visibility === "public" ? (
                          <IconWorld size={12} className="text-success" />
                        ) : (
                          <IconLock
                            size={12}
                            className="text-muted-foreground"
                          />
                        )}
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {SOURCE_LABELS[entry.source] ?? entry.source}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </m.div>
            ))}
          </div>
        )}

        {/* Connect GitHub CTA */}
        {!loading && !hasGithub && entries.length > 0 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-12 text-center"
          >
            <div className="inline-flex items-center gap-3 rounded-2xl px-5 py-3 border bg-glass-fill/50 border-glass-border">
              <IconBrandGithub size={18} className="text-muted-foreground" />
              <span className="text-sm text-foreground-secondary">
                Connect GitHub to auto-sync commits
              </span>
              <Link
                href="/dashboard/integrations"
                className="text-xs font-medium text-primary"
              >
                Connect
              </Link>
            </div>
          </m.div>
        )}
      </div>
    </div>
  );
}
