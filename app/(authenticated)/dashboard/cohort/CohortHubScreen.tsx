"use client";

import { m } from "framer-motion";
import {
  BookOpen,
  Calendar,
  DollarSign,
  Loader2,
  MapPin,
  MessageSquare,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/accelerator";

// ─── Types ───────────────────────────────────────────────────────────

type TabKey = "people" | "events" | "content";

interface PodMember {
  id: string;
  name: string;
  track: string;
  handle: string;
}

interface PodComment {
  id: string;
  authorName: string;
  body: string;
  timestamp: string;
  replies?: PodComment[];
}

interface CohortSession {
  id: string;
  title: string;
  startsAt: string; // ISO
  facilitatorName: string;
  facilitatorAvatar?: string;
  rsvpd?: boolean;
  recordingUrl?: string;
}

interface ResourceItem {
  id: string;
  title: string;
  description: string;
  category: string;
  icon: "map" | "money" | "users";
  url: string;
}

interface Video {
  id: string;
  title: string;
  category: string;
  duration: string;
  thumbnail?: string;
  embedUrl: string;
  description: string;
}

// ─── TabBar ──────────────────────────────────────────────────────────

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "people", label: "People" },
  { key: "events", label: "Events" },
  { key: "content", label: "Content" },
];

function TabBar({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (k: TabKey) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Cohort sections"
      className="flex w-full items-center gap-1 rounded-[20px] border border-glass-border bg-glass-fill p-2 backdrop-blur-[56px]"
    >
      {TABS.map((t) => {
        const isActive = t.key === active;
        return (
          <button
            key={t.key}
            role="tab"
            id={`cohort-tab-${t.key}`}
            aria-selected={isActive}
            aria-controls={`cohort-panel-${t.key}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(t.key)}
            className={`flex-1 h-10 rounded-[12px] text-[14px] transition-colors font-[family-name:var(--font-geist)] ${
              isActive
                ? "bg-glass-fill-elevated text-foreground font-semibold"
                : "text-foreground-secondary hover:text-foreground font-medium"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── People Tab ──────────────────────────────────────────────────────

function PeoplePanel({
  pod,
  comments,
  onPost,
}: {
  pod: PodMember[];
  comments: PodComment[];
  onPost: (text: string) => void | Promise<void>;
}) {
  const [draft, setDraft] = useState("");

  return (
    <div className="space-y-6">
      {/* Pod section */}
      <section className="rounded-[20px] border border-primary/15 bg-glass-fill p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(59,130,246,0.08)]">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-[16px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
            Your Pod
          </h2>
          <span className="text-[13px] text-foreground-secondary">
            ({pod.length} members)
          </span>
        </div>
        {pod.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {pod.map((m) => (
              <a
                key={m.id}
                href={`/b/${m.handle}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-[14px] border border-glass-border bg-glass-fill p-3 transition-colors hover:bg-glass-fill-elevated"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                  {m.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-foreground">
                    {m.name}
                  </p>
                  <span className="inline-flex items-center rounded-full bg-glass-fill-elevated px-2 py-0.5 text-[11px] font-medium text-foreground-secondary mt-0.5">
                    {m.track}
                  </span>
                </div>
                <span className="shrink-0 text-[12px] font-medium text-primary">
                  @{m.handle}
                </span>
              </a>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Users size={20} strokeWidth={1.5} />}
            title="Your pod will appear here once your cohort kicks off."
          />
        )}
      </section>

      {/* Pod thread */}
      <section className="rounded-[20px] border border-glass-border bg-glass-fill backdrop-blur-[56px]">
        <div className="border-b border-glass-border px-6 py-5">
          <h2 className="text-[16px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
            Pod thread
          </h2>
          <p className="mt-1 text-[13px] text-foreground-secondary">
            Only your pod sees this
          </p>
        </div>

        {comments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<MessageSquare size={20} strokeWidth={1.5} />}
              title="Start the conversation. Your pod is here."
            />
          </div>
        ) : (
          <div className="divide-y divide-glass-border">
            {comments.map((c) => (
              <div key={c.id} className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                    {c.authorName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <p className="text-[13px] font-semibold text-foreground">
                        {c.authorName}
                      </p>
                      <p className="text-[12px] text-foreground-secondary">
                        {c.timestamp}
                      </p>
                    </div>
                    <p className="mt-1 text-[14px] text-foreground">{c.body}</p>
                  </div>
                </div>
                {c.replies && c.replies.length > 0 && (
                  <div className="ml-8 mt-3 space-y-3 border-l-2 border-glass-border pl-4">
                    {c.replies.map((r) => (
                      <div key={r.id} className="flex items-start gap-3">
                        <div className="h-8 w-8 shrink-0 rounded-full bg-glass-fill-elevated" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <p className="text-[13px] font-semibold text-foreground">
                              {r.authorName}
                            </p>
                            <p className="text-[12px] text-foreground-secondary">
                              {r.timestamp}
                            </p>
                          </div>
                          <p className="mt-1 text-[14px] text-foreground">
                            {r.body}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          className="flex items-end gap-3 border-t border-glass-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const text = draft.trim();
            if (!text) {
              return;
            }
            void onPost(text);
            setDraft("");
          }}
        >
          <div className="h-10 w-10 shrink-0 rounded-full bg-glass-fill-elevated" />
          <textarea
            aria-label="Post a comment to your pod"
            placeholder="Say something to your pod..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                const text = draft.trim();
                if (!text) {
                  return;
                }
                void onPost(text);
                setDraft("");
              }
            }}
            rows={1}
            className="min-h-10 max-h-[120px] flex-1 resize-none rounded-[14px] border border-glass-border bg-glass-fill px-4 py-2.5 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-foreground px-4 text-[13px] font-semibold text-background transition-opacity disabled:opacity-30"
          >
            Post
          </button>
        </form>
      </section>
    </div>
  );
}

// ─── Events Tab ──────────────────────────────────────────────────────

function daysUntil(iso: string): number {
  const ms = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

function EventsPanel({
  next,
  past,
  demoDay,
}: {
  next: CohortSession | null;
  past: CohortSession[];
  demoDay: string | null;
}) {
  const demoDays = demoDay ? daysUntil(demoDay) : null;
  const demoActive = demoDays !== null && demoDays <= 14;

  return (
    <div className="space-y-6">
      {/* Next session */}
      {next ? (
        <section className="rounded-[20px] border border-primary/15 bg-glass-fill p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(59,130,246,0.08)]">
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[1px] text-primary font-[family-name:var(--font-geist)]">
                Upcoming
              </p>
              <h3 className="mt-2 text-[18px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
                {next.title}
              </h3>
              <p className="mt-1 text-[14px] text-foreground">
                {new Date(next.startsAt).toLocaleString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">
                  {next.facilitatorName.charAt(0).toUpperCase()}
                </div>
                <p className="text-[13px] text-foreground-secondary">
                  {next.facilitatorName}
                </p>
              </div>
              <div className="mt-5 flex items-center gap-3">
                {next.rsvpd ? (
                  <button
                    type="button"
                    className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-glass-border bg-glass-fill-elevated px-4 text-[13px] font-medium text-foreground"
                  >
                    <span className="inline-block h-2 w-2 rounded-full bg-success" />
                    RSVP&apos;d
                  </button>
                ) : (
                  <button
                    type="button"
                    className="inline-flex h-10 items-center rounded-[12px] bg-foreground px-4 text-[13px] font-semibold text-background"
                  >
                    RSVP
                  </button>
                )}
                <button
                  type="button"
                  className="inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                >
                  Add to calendar
                </button>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-center rounded-[14px] border border-glass-border bg-glass-fill px-5 py-4">
              <span className="text-[36px] font-bold text-foreground font-[family-name:var(--font-geist)] leading-none">
                {daysUntil(next.startsAt)}
              </span>
              <span className="mt-1 text-[13px] font-medium text-foreground-secondary">
                days until session
              </span>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-[20px] border border-glass-border bg-glass-fill p-6 backdrop-blur-[56px]">
          <EmptyState
            icon={<Calendar size={20} strokeWidth={1.5} />}
            title="No upcoming sessions"
            description="Your next session will appear here once it's scheduled."
          />
        </section>
      )}

      {/* Demo Day countdown */}
      {demoActive && demoDay && (
        <section className="rounded-[20px] border border-primary/25 bg-glass-fill p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(59,130,246,0.18)]">
          <p className="text-[11px] font-bold uppercase tracking-[1px] text-primary font-[family-name:var(--font-geist)]">
            Demo Day
          </p>
          <div className="mt-4 flex flex-col items-center text-center">
            <span className="text-[48px] font-bold text-foreground font-[family-name:var(--font-geist)] leading-none">
              {demoDays}
            </span>
            <span className="mt-1 text-[13px] font-medium text-foreground-secondary">
              days to go
            </span>
          </div>
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              className="inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
            >
              Invite your network
            </button>
          </div>
        </section>
      )}

      {/* Past sessions */}
      <section className="rounded-[20px] border border-glass-border bg-glass-fill p-6 backdrop-blur-[56px]">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-[16px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
            Past sessions
          </h2>
          <button
            type="button"
            className="text-[13px] font-medium text-primary transition-opacity hover:opacity-80"
          >
            View recordings
          </button>
        </div>
        {past.length === 0 ? (
          <EmptyState
            icon={<Calendar size={20} strokeWidth={1.5} />}
            title="Sessions will appear here once your cohort kicks off."
          />
        ) : (
          <div className="space-y-2">
            {past.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-4 rounded-[14px] border border-glass-border bg-glass-fill px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-foreground">
                    {s.title}
                  </p>
                  <p className="text-[12px] text-foreground-secondary">
                    {new Date(s.startsAt).toLocaleDateString()}
                  </p>
                </div>
                {s.recordingUrl ? (
                  <a
                    href={s.recordingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                  >
                    Watch recording
                  </a>
                ) : (
                  <span className="text-[13px] text-foreground-secondary">
                    Recording not available
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ─── Content Tab ─────────────────────────────────────────────────────

function ContentPanel({
  videos,
  resources,
}: {
  videos: Video[];
  resources: ResourceItem[];
}) {
  const [active, setActive] = useState<Video | null>(null);

  const resourceIcon = (k: ResourceItem["icon"]) => {
    if (k === "money") {
      return <DollarSign size={20} strokeWidth={1.5} />;
    }
    if (k === "users") {
      return <Users size={20} strokeWidth={1.5} />;
    }
    return <MapPin size={20} strokeWidth={1.5} />;
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[20px] border border-glass-border bg-glass-fill p-6 backdrop-blur-[56px]">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-[16px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
            AI tools
          </h2>
          <span className="text-[13px] text-foreground-secondary">
            {videos.length}
          </span>
        </div>
        {videos.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={20} strokeWidth={1.5} />}
            title="Resources are being added. Check back after your first session."
          />
        ) : (
          <div className="space-y-2">
            {videos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setActive(v)}
                className="flex w-full items-center gap-4 rounded-[14px] border border-glass-border bg-glass-fill p-3 text-left transition-colors hover:bg-glass-fill-elevated"
              >
                <div className="h-12 w-12 shrink-0 rounded-[12px] bg-glass-fill-elevated" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-foreground">
                    {v.title}
                  </p>
                  <span className="mt-0.5 inline-flex items-center rounded-full bg-glass-fill-elevated px-2 py-0.5 text-[11px] font-medium text-foreground-secondary">
                    {v.category}
                  </span>
                </div>
                <span className="shrink-0 text-[12px] text-foreground-secondary">
                  {v.duration}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[20px] border border-glass-border bg-glass-fill p-6 backdrop-blur-[56px]">
        <div className="mb-4">
          <h2 className="text-[16px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
            Resources
          </h2>
        </div>
        {resources.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={20} strokeWidth={1.5} />}
            title="Resources are being added. Check back after your first session."
          />
        ) : (
          <div className="space-y-2">
            {resources.map((r) => (
              <div
                key={r.id}
                className="flex items-center gap-4 rounded-[14px] border border-glass-border bg-glass-fill p-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-glass-fill-elevated text-foreground-secondary">
                  {resourceIcon(r.icon)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-foreground">
                    {r.title}
                  </p>
                  <p className="truncate text-[13px] text-foreground-secondary">
                    {r.description}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center rounded-full bg-glass-fill-elevated px-2 py-0.5 text-[11px] font-medium text-foreground-secondary">
                  {r.category}
                </span>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                >
                  Visit
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Video Dialog */}
      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
          className="fixed inset-0 z-50 flex items-center justify-center px-6"
          onClick={() => setActive(null)}
        >
          <div className="absolute inset-0 bg-[rgba(10,13,20,0.6)] backdrop-blur-[8px]" />
          <div
            className="relative w-full max-w-[720px] rounded-[20px] border border-glass-border-strong bg-glass-fill-strong p-6 backdrop-blur-[56px]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[18px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
              {active.title}
            </h3>
            <div className="mt-4 aspect-video w-full overflow-hidden rounded-[14px] border border-glass-border bg-black">
              <iframe
                src={active.embedUrl}
                title={active.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <p className="mt-4 text-[14px] leading-[1.5] text-foreground-secondary">
              {active.description}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setActive(null)}
                className="inline-flex h-9 items-center rounded-[12px] px-4 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main ────────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

function formatRelativeTime(date: Date): string {
  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) {
    return "just now";
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return `${diffHr}h ago`;
  }
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) {
    return `${diffDay}d ago`;
  }
  return date.toLocaleDateString();
}

export function CohortHubScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [active, setActive] = useState<TabKey>("people");
  const [comments, setComments] = useState<PodComment[]>([]);

  // Cohort data
  const [pod, setPod] = useState<PodMember[]>([]);
  const [sessions, setSessions] = useState<CohortSession[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);

  // Fetch cohort data when builder has cohortId
  const fetchCohortData = useCallback(
    async (cohortId: string, podId?: string) => {
      const token = await getIdToken();
      if (!token) {
        return;
      }

      setDataLoading(true);
      try {
        const fetches: Promise<Response>[] = [
          fetch(`/api/cohort/${cohortId}/sessions`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`/api/cohort/${cohortId}/resources`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`/api/cohort/${cohortId}/members`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ];
        // Fetch pod comments if builder is in a pod
        if (podId) {
          fetches.push(
            fetch(`/api/cohort/pod/${podId}/comments`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          );
        }
        const results = await Promise.all(fetches);
        const sessionsRes = results[0]!;
        const resourcesRes = results[1]!;
        const membersRes = results[2]!;
        const commentsRes = results[3];

        if (sessionsRes.ok) {
          const sessionsData = (await sessionsRes.json()) as Array<{
            id: string;
            title: string;
            date: string | null;
            facilitator: string | null;
            recordingUrl: string | null;
            isPast: boolean;
          }>;
          setSessions(
            sessionsData.map((s) => ({
              id: s.id,
              title: s.title,
              startsAt: s.date ?? "",
              facilitatorName: s.facilitator ?? "TBA",
              recordingUrl: s.recordingUrl ?? undefined,
            })),
          );
        }

        if (resourcesRes.ok) {
          const resourcesData = (await resourcesRes.json()) as Array<{
            id: string;
            type: "video" | "resource";
            title: string;
            description: string;
            url: string;
            category: string;
            duration?: string;
            icon?: string;
          }>;

          const vids: Video[] = [];
          const res: ResourceItem[] = [];

          for (const r of resourcesData) {
            if (r.type === "video") {
              vids.push({
                id: r.id,
                title: r.title,
                category: r.category,
                duration: r.duration ?? "",
                embedUrl: r.url,
                description: r.description,
              });
            } else {
              res.push({
                id: r.id,
                title: r.title,
                description: r.description,
                category: r.category,
                icon: (r.icon as "map" | "money" | "users") ?? "map",
                url: r.url,
              });
            }
          }

          setVideos(vids);
          setResources(res);
        }

        if (membersRes.ok) {
          const membersData = (await membersRes.json()) as Array<{
            id: string;
            name: string;
            handle: string;
            track: string;
          }>;
          setPod(membersData);
        }

        // Load pod comments
        if (commentsRes?.ok) {
          const commentsData = (await commentsRes.json()) as Array<{
            id: string;
            authorName: string;
            body: string;
            createdAt: string | null;
          }>;
          setComments(
            commentsData.map((c) => ({
              id: c.id,
              authorName: c.authorName,
              body: c.body,
              timestamp: c.createdAt
                ? formatRelativeTime(new Date(c.createdAt))
                : "",
            })),
          );
        }
      } catch {
        setFetchError(true);
      } finally {
        setDataLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          setLoading(false);
          return;
        }
        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { builder: Builder | null };
          setBuilder(data.builder);
          // Fetch cohort data if builder is in a cohort
          if (data.builder?.cohortId) {
            void fetchCohortData(data.builder.cohortId, data.builder.podId);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [user, fetchCohortData]);

  const inCohort = useMemo(() => Boolean(builder?.cohortId), [builder]);

  useEffect(() => {
    if (!loading && !inCohort) {
      router.replace("/dashboard");
    }
  }, [inCohort, loading, router]);

  // Split sessions into upcoming and past
  const now = Date.now();
  const next = useMemo(() => {
    const upcoming = sessions
      .filter((s) => s.startsAt && new Date(s.startsAt).getTime() > now)
      .sort(
        (a, b) =>
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
      );
    return upcoming[0] ?? null;
  }, [sessions, now]);

  const past = useMemo(() => {
    return sessions
      .filter((s) => s.startsAt && new Date(s.startsAt).getTime() <= now)
      .sort(
        (a, b) =>
          new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime(),
      );
  }, [sessions, now]);

  const handlePost = useCallback(
    async (text: string) => {
      const podId = builder?.podId;
      if (!podId) {
        // No pod — optimistic-only (shouldn't happen in normal flow)
        setComments((prev) => [
          {
            id: `local-${Date.now()}`,
            authorName: builder?.name ?? "You",
            body: text,
            timestamp: "just now",
          },
          ...prev,
        ]);
        return;
      }

      // Optimistic update
      const tempId = `local-${Date.now()}`;
      setComments((prev) => [
        {
          id: tempId,
          authorName: builder?.name ?? "You",
          body: text,
          timestamp: "just now",
        },
        ...prev,
      ]);

      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch(`/api/cohort/pod/${podId}/comments`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ body: text }),
        });
        if (res.ok) {
          const created = (await res.json()) as { id: string };
          // Replace temp ID with real ID
          setComments((prev) =>
            prev.map((c) => (c.id === tempId ? { ...c, id: created.id } : c)),
          );
        }
      } catch {
        toast.error("Failed to post comment. Please try again.");
      }
    },
    [builder],
  );

  return (
    <div className="relative min-h-dvh">
      <div className="relative z-10 px-8 py-10 md:px-12 md:pl-24">
        <div className="mx-auto max-w-[1200px]">
          {/* Title */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0, 0, 0.58, 1] }}
            className="mb-8 space-y-2"
          >
            <h1 className="text-[28px] font-bold tracking-[-0.01em] text-foreground font-[family-name:var(--font-geist)]">
              Cohort
            </h1>
            <p className="text-[14px] text-foreground-secondary">
              Tools, your pod, sessions, and resources — all in one place.
            </p>
          </m.div>

          {loading ? (
            <div className="rounded-[20px] border border-glass-border bg-glass-fill p-8 backdrop-blur-[56px]">
              <div className="h-6 w-40 animate-pulse rounded bg-glass-fill-elevated" />
              <div className="mt-4 h-4 w-64 animate-pulse rounded bg-glass-fill-elevated" />
            </div>
          ) : !inCohort ? (
            <div className="rounded-[20px] border border-glass-border bg-glass-fill p-8 backdrop-blur-[56px] text-center">
              <h2 className="text-lg font-semibold text-foreground">
                Not enrolled in a cohort
              </h2>
              <p className="mt-2 text-[14px] text-foreground-secondary">
                Join a cohort to connect with your pod, attend sessions, and
                access resources.
              </p>
              <a
                href="/opportunities"
                className="mt-6 inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
              >
                Browse cohorts
              </a>
            </div>
          ) : (
            <>
              <TabBar active={active} onChange={setActive} />
              {dataLoading && (
                <div className="mt-6 flex items-center justify-center gap-2 text-foreground-secondary">
                  <Loader2 size={16} className="animate-spin" />
                  <span className="text-[14px]">Loading cohort data...</span>
                </div>
              )}
              {fetchError && !dataLoading && (
                <div className="mt-6 rounded-[20px] border border-destructive/20 bg-glass-fill p-6 text-center">
                  <p className="text-sm text-foreground">
                    Failed to load cohort data
                  </p>
                  <p className="mt-1 text-xs text-foreground-secondary">
                    Please try refreshing the page.
                  </p>
                  <button
                    onClick={() => {
                      setFetchError(false);
                      if (builder?.cohortId) {
                        void fetchCohortData(builder.cohortId, builder.podId);
                      }
                    }}
                    className="mt-4 inline-flex items-center justify-center rounded-xl border border-glass-border bg-glass-fill-elevated px-4 py-2 text-sm font-medium text-foreground hover:bg-glass-fill-strong transition-colors"
                  >
                    Retry
                  </button>
                </div>
              )}
              <div className="mt-6">
                {/* Each panel */}
                <div
                  role="tabpanel"
                  id="cohort-panel-people"
                  aria-labelledby="cohort-tab-people"
                  hidden={active !== "people"}
                >
                  {active === "people" && (
                    <PeoplePanel
                      pod={pod}
                      comments={comments}
                      onPost={handlePost}
                    />
                  )}
                </div>
                <div
                  role="tabpanel"
                  id="cohort-panel-events"
                  aria-labelledby="cohort-tab-events"
                  hidden={active !== "events"}
                >
                  {active === "events" && (
                    <EventsPanel next={next} past={past} demoDay={null} />
                  )}
                </div>
                <div
                  role="tabpanel"
                  id="cohort-panel-content"
                  aria-labelledby="cohort-tab-content"
                  hidden={active !== "content"}
                >
                  {active === "content" && (
                    <ContentPanel videos={videos} resources={resources} />
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
