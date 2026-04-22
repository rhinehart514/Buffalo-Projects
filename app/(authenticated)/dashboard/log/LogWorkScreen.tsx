"use client";

import {
  IconBrandGithub,
  IconGitCommit,
  IconGitMerge,
  IconMicrophone,
  IconPlus,
  IconRocket,
  IconUsers,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { WorkEntry } from "@/types/accelerator";

// ── Helpers ─────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

function entryDate(entry: WorkEntry): Date {
  if (entry.createdAt) {
    if (typeof entry.createdAt === "string") {
      return new Date(entry.createdAt);
    }
    if (entry.createdAt instanceof Date) {
      return entry.createdAt;
    }
  }
  if (entry.dateKey) {
    return new Date(entry.dateKey + "T00:00:00");
  }
  return new Date();
}

function formatEyebrow(entry: WorkEntry): string {
  const d = entryDate(entry);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const yesterday = new Date(Date.now() - 86400000);
  const isYesterday = d.toDateString() === yesterday.toDateString();
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const isThisWeek = d.getTime() >= weekAgo.getTime();

  const day = DAYS[d.getDay()];
  const month = MONTHS[d.getMonth()];
  const dateStr = `${day} · ${month} ${d.getDate()}`;

  if (isToday) {
    return `${dateStr} · TODAY`;
  }
  if (isYesterday) {
    return `${dateStr} · YESTERDAY`;
  }
  if (isThisWeek) {
    return `${dateStr} · THIS WEEK`;
  }
  return dateStr;
}

function formatEntryTime(entry: WorkEntry): string | null {
  if (!entry.createdAt) {
    return null;
  }
  const d = entryDate(entry);
  const h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${m.toString().padStart(2, "0")} ${ampm}`;
}

type EntryKind = "deploy" | "commit" | "merge" | "review" | "pitch" | "note";

function classifyEntry(entry: WorkEntry): EntryKind {
  const title = entry.title.toLowerCase();
  const source = entry.source;
  if (
    title.includes("deploy") ||
    title.includes("release") ||
    source === "github_release"
  ) {
    return "deploy";
  }
  if (title.includes("merge") || title.includes("pr ")) {
    return "merge";
  }
  if (
    title.includes("review") ||
    title.includes("mentor") ||
    title.includes("feedback")
  ) {
    return "review";
  }
  if (
    title.includes("pitch") ||
    title.includes("demo day") ||
    title.includes("practiced")
  ) {
    return "pitch";
  }
  if (
    source === "github_commit" ||
    title.includes("commit") ||
    title.includes("push")
  ) {
    return "commit";
  }
  return "note";
}

function getEntryIcon(kind: EntryKind) {
  switch (kind) {
    case "deploy":
      return <IconRocket size={16} className="text-[#3B82F6]" />;
    case "merge":
      return <IconGitMerge size={16} className="text-[#8B8FA5]" />;
    case "review":
      return <IconUsers size={16} className="text-[#8B8FA5]" />;
    case "pitch":
      return <IconMicrophone size={16} className="text-[#8B8FA5]" />;
    case "commit":
      return <IconGitCommit size={16} className="text-[#8B8FA5]" />;
    default:
      return <IconGitCommit size={16} className="text-[#8B8FA5]" />;
  }
}

type TagTone = "accent" | "success" | "warning" | "neutral";

interface EntryTag {
  label: string;
  tone: TagTone;
}

function tagsForEntry(entry: WorkEntry, kind: EntryKind): EntryTag[] {
  const tags: EntryTag[] = [];
  const title = entry.title.toLowerCase();

  if (kind === "deploy") {
    const env = title.includes("staging") ? "Staging" : "Production";
    tags.push({ label: env, tone: "accent" });
    tags.push({ label: "Shipped", tone: "success" });
    return tags;
  }
  if (kind === "commit" || kind === "merge") {
    if (entry.githubData?.repoName) {
      tags.push({ label: entry.githubData.repoName, tone: "accent" });
    } else {
      tags.push({ label: "Code", tone: "accent" });
    }
    return tags;
  }
  if (kind === "review") {
    tags.push({ label: "Mentorship", tone: "neutral" });
    tags.push({ label: "Learning", tone: "warning" });
    return tags;
  }
  if (kind === "pitch") {
    tags.push({ label: "Fundraising", tone: "neutral" });
    tags.push({ label: "Launch", tone: "neutral" });
    return tags;
  }
  tags.push({ label: "Journal", tone: "neutral" });
  return tags;
}

function tagClasses(tone: TagTone): string {
  switch (tone) {
    case "accent":
      return "bg-[#3B82F60F] border border-[#3B82F620] text-[#60A5FA]";
    case "success":
      return "bg-[#5CB85C1A] border border-[#5CB85C30] text-[#5CB85C]";
    case "warning":
      return "bg-[#F59E0B1A] border border-[#F59E0B30] text-[#F59E0B]";
    default:
      return "bg-[#FFFFFF06] border border-[#FFFFFF14] text-[#8B8FA5]";
  }
}

// ── Tabs ────────────────────────────────────────────────────────────

type TimeFilter = "all" | "week" | "month" | "shipped";

const TABS: { key: TimeFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "shipped", label: "Shipped" },
];

function filterEntries(entries: WorkEntry[], tab: TimeFilter): WorkEntry[] {
  if (tab === "all") {
    return entries;
  }
  const now = Date.now();
  if (tab === "week") {
    const weekAgo = now - 7 * 86400000;
    return entries.filter((e) => entryDate(e).getTime() >= weekAgo);
  }
  if (tab === "month") {
    const monthAgo = now - 30 * 86400000;
    return entries.filter((e) => entryDate(e).getTime() >= monthAgo);
  }
  if (tab === "shipped") {
    return entries.filter((e) => classifyEntry(e) === "deploy");
  }
  return entries;
}

// ── Demo entries (when empty) ───────────────────────────────────────

function demoEntry(input: {
  id: string;
  source: WorkEntry["source"];
  title: string;
  annotation: string;
  hoursAgo: number;
  githubData?: WorkEntry["githubData"];
}): WorkEntry {
  const when = new Date(Date.now() - input.hoursAgo * 3_600_000);
  return {
    id: input.id,
    builderId: "demo",
    source: input.source,
    title: input.title,
    annotation: input.annotation,
    visibility: "public",
    dateKey: when.toISOString().slice(0, 10),
    occurredAt: when,
    createdAt: when,
    ...(input.githubData ? { githubData: input.githubData } : {}),
  };
}

const DEMO_ENTRIES: WorkEntry[] = [
  demoEntry({
    id: "d1",
    source: "github_release",
    title: "Deployed v0.9.3 to staging",
    annotation:
      "Bundle down 23% on initial load. All integration tests green. Zero-downtime cutover with shadow traffic validation running for 24h.",
    hoursAgo: 2,
  }),
  demoEntry({
    id: "d2",
    source: "github_commit",
    title: "Pushed 4 commits to prediction-engine/frontend",
    annotation:
      "Refactored chart components, added loading skeletons, and fixed responsive breakpoints across the analytics dashboard.",
    hoursAgo: 6,
    githubData: { repoName: "Prediction Engine", repoUrl: "" },
  }),
  demoEntry({
    id: "d3",
    source: "manual",
    title: "Portfolio Review — feedback from 3 mentors",
    annotation:
      "Key takeaway: simplify the value prop on the landing page. Mentor suggested A/B testing the hero copy against the current deck narrative.",
    hoursAgo: 26,
  }),
  demoEntry({
    id: "d4",
    source: "github_release",
    title: "Deployed v0.9.2 to production",
    annotation:
      "First production deploy with the new CI/CD pipeline. Zero-downtime migration completed successfully with rollback ready at every stage.",
    hoursAgo: 4 * 24,
  }),
  demoEntry({
    id: "d5",
    source: "github_commit",
    title: "Merged PR #47 — PostgreSQL connection pooling",
    annotation:
      "Reduced database connection overhead by 60%. Implemented pgBouncer with transaction-level pooling and p95 latency dropped from 140ms to 58ms.",
    hoursAgo: 6 * 24,
    githubData: { repoName: "Buffalo Beta", repoUrl: "" },
  }),
  demoEntry({
    id: "d6",
    source: "manual",
    title: "Demo Day prep — practiced 5-min pitch",
    annotation:
      "Refined narrative arc: problem → insight → demo → traction → ask. Got pacing feedback from cohort leads and tightened the opening hook.",
    hoursAgo: 8 * 24,
  }),
];

// ── Entry Card ──────────────────────────────────────────────────────

function EntryCard({ entry }: { entry: WorkEntry }) {
  const kind = classifyEntry(entry);
  const eyebrow = formatEyebrow(entry);
  const time = formatEntryTime(entry);
  const tags = tagsForEntry(entry, kind);

  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[11px] font-medium uppercase tracking-[2.5px] font-mono text-[#5C6078]">
        <span className={kind === "deploy" ? "text-[#3B82F6]" : ""}>
          {eyebrow}
        </span>
      </span>

      <div
        className="rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF08] px-6 py-[22px] flex flex-col gap-3.5"
        style={{
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="shrink-0">{getEntryIcon(kind)}</span>
            <h3 className="text-[17px] font-semibold text-[#EAEDF3] leading-snug truncate">
              {entry.title}
            </h3>
          </div>
          {time && (
            <span className="shrink-0 text-[11px] font-medium uppercase tracking-[2px] font-mono text-[#5C6078] pt-1">
              {time}
            </span>
          )}
        </div>

        {/* Body */}
        {entry.annotation && (
          <p className="text-[14px] text-[#8B8FA5] leading-[1.6]">
            {entry.annotation}
          </p>
        )}

        {/* Footer — tags */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2 flex-wrap">
            {tags.map((tag) => (
              <span
                key={tag.label}
                className={`inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-medium ${tagClasses(tag.tone)}`}
              >
                {tag.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function LogWorkScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasGithub, setHasGithub] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tab, setTab] = useState<TimeFilter>("all");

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
    const title = newTitle.trim();
    if (!title) {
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
        body: JSON.stringify({ title }),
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

  const displayEntries = useMemo(() => {
    const source = entries.length > 0 ? entries : DEMO_ENTRIES;
    return filterEntries(source, tab);
  }, [entries, tab]);

  const totalEntries =
    entries.length > 0 ? entries.length : DEMO_ENTRIES.length;
  const shippedThisMonth = useMemo(() => {
    const source = entries.length > 0 ? entries : DEMO_ENTRIES;
    const monthAgo = Date.now() - 30 * 86400000;
    return source.filter(
      (e) =>
        classifyEntry(e) === "deploy" && entryDate(e).getTime() >= monthAgo,
    ).length;
  }, [entries]);

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-[#8B8FA5]">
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
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
        }}
      />

      {/* Glows */}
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
          top: 1200,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.07) 0%, transparent 70%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 px-12 py-10 pl-24">
        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-3.5 mb-10"
        >
          {/* Eyebrow */}
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]" />
            <span className="text-[12px] font-medium uppercase tracking-[2.5px] font-mono text-[#3B82F6]">
              Journal
            </span>
          </div>

          {/* Title row */}
          <div className="flex items-center justify-between gap-6">
            <h1 className="text-[56px] font-bold text-[#EAEDF3] tracking-[-2px] leading-[1] font-[family-name:var(--font-geist)]">
              Log
            </h1>
            <button
              onClick={() => {
                const input = document.getElementById("log-entry-input");
                input?.focus();
              }}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#3B82F6] text-white text-sm font-semibold hover:bg-[#2563EB] transition-colors"
            >
              <IconPlus size={16} />
              Add entry
            </button>
          </div>

          {/* Subtitle */}
          <p className="text-[16px] text-[#8B8FA5] leading-[1.5] max-w-[640px]">
            A living record of what you built, learned, and shipped. Your weekly
            signal to mentors and your future self.
          </p>
        </m.div>

        {/* Quick capture */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="mb-6"
        >
          <div
            className="flex items-center gap-3 h-[52px] rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-5"
            style={{
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
            }}
          >
            <IconGitCommit size={18} className="text-[#5C6078] shrink-0" />
            <input
              id="log-entry-input"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="What did you build, learn, or ship today?"
              className="flex-1 bg-transparent text-[15px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none"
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
              className="flex items-center justify-center h-8 px-3.5 rounded-full bg-[#3B82F6] text-white text-xs font-semibold disabled:opacity-30 transition-opacity shrink-0"
            >
              Log
            </button>
          </div>
        </m.div>

        {/* Tabs + stats */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.08 }}
          className="flex items-end justify-between gap-6 border-b border-[#FFFFFF0A] mb-7"
        >
          <div className="flex gap-8">
            {TABS.map((t) => {
              const active = t.key === tab;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className="flex flex-col gap-3 pb-0 px-0.5 group"
                >
                  <span
                    className={`text-sm transition-colors ${
                      active
                        ? "text-[#EAEDF3] font-semibold"
                        : "text-[#8B8FA5] font-medium group-hover:text-[#EAEDF3]"
                    }`}
                  >
                    {t.label}
                  </span>
                  <span
                    className={`h-0.5 w-7 ${active ? "bg-[#3B82F6]" : "bg-transparent"}`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4 pb-2.5">
            <span className="text-[12px] font-medium uppercase tracking-[2px] font-mono text-[#5C6078]">
              {totalEntries} {totalEntries === 1 ? "entry" : "entries"}
            </span>
            <span className="w-[3px] h-[3px] rounded-full bg-[#5C6078]" />
            <span className="text-[12px] font-medium uppercase tracking-[2px] font-mono text-[#3B82F6]">
              {shippedThisMonth} Shipped this month
            </span>
          </div>
        </m.div>

        {/* Timeline */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 rounded-2xl animate-pulse bg-[#FFFFFF06]"
              />
            ))}
          </div>
        ) : displayEntries.length === 0 ? (
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <p className="text-sm text-[#8B8FA5]">
              No entries match this filter.
            </p>
            <p className="mt-1 text-xs text-[#5C6078]">
              Log what you shipped or connect GitHub to auto-sync.
            </p>
            {!hasGithub && (
              <Link
                href="/dashboard/integrations"
                className="inline-flex items-center gap-2 mt-4 text-xs text-[#3B82F6] hover:text-[#60A5FA] transition-colors"
              >
                <IconBrandGithub size={14} />
                Connect GitHub
              </Link>
            )}
          </m.div>
        ) : (
          <div className="flex flex-col gap-7">
            {displayEntries.map((entry, idx) => (
              <m.div
                key={entry.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.04, 0.3) }}
              >
                <EntryCard entry={entry} />
              </m.div>
            ))}

            {/* End of journal */}
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="flex items-center justify-center gap-2.5 pt-2"
            >
              <span className="w-1 h-1 rounded-full bg-[#5C6078]" />
              <span className="text-[11px] font-medium uppercase tracking-[2.5px] font-mono text-[#5C6078]">
                End of journal · Load earlier
              </span>
              <span className="w-1 h-1 rounded-full bg-[#5C6078]" />
            </m.div>
          </div>
        )}

        {/* Connect GitHub CTA */}
        {!loading && !hasGithub && entries.length > 0 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="mt-10 text-center"
          >
            <div className="inline-flex items-center gap-3 rounded-2xl px-5 py-3 border bg-[#FFFFFF06] border-[#FFFFFF14]">
              <IconBrandGithub size={18} className="text-[#8B8FA5]" />
              <span className="text-sm text-[#8B8FA5]">
                Connect GitHub to auto-sync commits
              </span>
              <Link
                href="/dashboard/integrations"
                className="text-xs font-medium text-[#3B82F6]"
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
