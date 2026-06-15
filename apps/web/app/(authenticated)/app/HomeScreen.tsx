"use client";

import { ExternalLink, Plus, Settings } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { toast } from "sonner";

import { AllActivityDrawer } from "./components/AllActivityDrawer";
import { NewProjectModal } from "./components/NewProjectModal";
import {
  RecognitionLine,
  type RecognitionMilestone,
} from "./components/RecognitionLine";
import { WorkspaceProjects } from "./components/WorkspaceProjects";
import { useAgentPresence, type PresenceFlash } from "./hooks/useAgentPresence";
import { useAppData } from "./hooks/useAppData";
import { buildWorkLog, type LogEntry } from "./lib/workLog";

import {
  Button,
  EmptyState,
  MatchCard,
  MaterialLayer,
  MobileActionDock,
  PageShell,
  RecordHero,
  Select,
  Skeleton,
  Textarea,
  VelocityGraph,
  type Match,
  type RecordHeroStat,
  type VelocityDay,
} from "@/components/ui-next";
import { TheField } from "@/components/visual/TheField";
import { VT_RECORD, vtStyle } from "@/lib/continuity";
import { deriveRoutingReadiness, qualifyingMatches } from "@/lib/readiness";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/domain";

// ── Cadence band gate ────────────────────────────────────────────────
// The hub graduates: the contribution-style cadence band only appears once the
// record proves a real rhythm (≥5 distinct active days), mirroring the public
// record's gate so a sparse hub never leads with empty squares.
const VELOCITY_REVEAL_DAYS = 5;
const VELOCITY_WINDOW_WEEKS = 16;

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

/** Build the cadence series (oldest→newest) + the distinct active-day count. */
function buildVelocity(
  log: LogEntry[],
  now: Date,
): { days: VelocityDay[]; activeDays: number } {
  const counts = new Map<string, number>();
  for (const entry of log) {
    const d = entry.date instanceof Date ? entry.date : new Date(entry.date);
    if (Number.isNaN(d.getTime())) {
      continue;
    }
    const key = isoDay(d);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const total = VELOCITY_WINDOW_WEEKS * 7;
  const start = new Date(now);
  start.setDate(start.getDate() - (total - 1));
  const days: VelocityDay[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = isoDay(d);
    days.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return { days, activeDays: counts.size };
}

function timeAgo(date: Date | string | undefined | null): string {
  if (!date) {
    return "—";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "—";
  }
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) {
    return "just now";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}h ago`;
  }
  if (seconds < 604800) {
    return `${Math.floor(seconds / 86400)}d ago`;
  }
  return `${Math.floor(seconds / 604800)}w ago`;
}

// ─── Quick-log composer (demoted: survives, but no longer the home) ──
// A builder can still jot a cross-project update; it is a quiet utility beneath
// the projects, not the front door.

function QuickLog({
  projects,
  onSaved,
  titleRef,
}: {
  projects: Project[];
  onSaved: () => void;
  titleRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const [title, setTitle] = useState("");
  const [annotation, setAnnotation] = useState("");
  const [projectId, setProjectId] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    const trimmed = title.trim();
    if (!trimmed || saving) {
      return;
    }
    setSaving(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: trimmed,
          annotation: annotation.trim() || undefined,
          projectId: projectId || undefined,
          visibility,
        }),
      });
      if (!res.ok) {
        toast.error("Could not log work");
        return;
      }
      setTitle("");
      setAnnotation("");
      setProjectId("");
      setVisibility("private");
      setExpanded(false);
      toast.success("Work logged");
      onSaved();
    } catch {
      toast.error("Could not log work");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MaterialLayer tone="quiet" className="rounded-shell p-3">
      <Textarea
        ref={titleRef}
        label="Log a quick update"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onFocus={() => setExpanded(true)}
        placeholder="Shipped the onboarding preview"
        maxLength={200}
        rows={expanded ? 2 : 1}
      />
      {expanded ? (
        <div className="mt-3 grid gap-3">
          <Textarea
            label="Notes"
            value={annotation}
            onChange={(event) => setAnnotation(event.target.value)}
            placeholder="What changed, why it matters, or where to inspect it"
            maxLength={4000}
            rows={2}
          />
          <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto] sm:items-end">
            <Select
              label="Project"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
            >
              <option value="">No project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
            <Select
              label="Visibility"
              value={visibility}
              onChange={(event) =>
                setVisibility(
                  event.target.value === "public" ? "public" : "private",
                )
              }
            >
              <option value="private">Private</option>
              <option value="public">Public</option>
            </Select>
            <Button
              onClick={() => void handleSubmit()}
              disabled={!title.trim() || saving}
              leftIcon={<Plus size={14} />}
              className="sm:mb-0.5"
            >
              {saving ? "Logging" : "Log work"}
            </Button>
          </div>
        </div>
      ) : null}
    </MaterialLayer>
  );
}

// ─── Main: the project-centric editable record ───────────────────────

export function HomeScreen() {
  const searchParams = useSearchParams();
  const {
    viewState,
    setViewState,
    builder,
    projects,
    vouches,
    workEntries,
    fetchData,
  } = useAppData();

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectMode, setNewProjectMode] = useState<"url" | "photo">("url");
  const [activityOpen, setActivityOpen] = useState(false);
  const workComposerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      const mode = searchParams.get("mode") === "photo" ? "photo" : "url";
      setNewProjectMode(mode);
      setNewProjectOpen(true);
      window.history.replaceState({}, "", "/app");
    }
  }, [searchParams]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("github") === "connected") {
      toast.success("GitHub connected");
    }
    if (params.get("github") === "error") {
      toast.error("GitHub connection failed");
    }
  }, []);

  const openNewProject = useCallback((mode: "url" | "photo" = "url") => {
    setNewProjectMode(mode);
    setNewProjectOpen(true);
  }, []);

  const focusWorkComposer = useCallback(() => {
    workComposerRef.current?.focus();
    workComposerRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, []);

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );
  const log = useMemo(() => buildWorkLog(workEntries), [workEntries]);
  // Cadence series + active-day count for the gated "Cadence" band.
  const velocity = useMemo(() => buildVelocity(log, new Date()), [log]);

  // ── PRESENCE intensity (ambient half) ──
  // TheField behind the header lives off the builder's REAL recent cadence —
  // how much shipping happened in the last ~30 days, decayed toward "now". No
  // fabricated energy: an idle record reads calm (≈0), a record with several
  // recent updates reads alive (→1). Honest texture, never a meter.
  const recentCadence = useMemo(() => {
    if (workEntries.length === 0) {
      return 0;
    }
    const now = Date.now();
    const WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30-day window
    // Sum a per-entry weight that decays linearly to zero across the window.
    const weight = workEntries.reduce((acc, entry) => {
      const t = new Date(entry.occurredAt ?? entry.createdAt ?? now).getTime();
      if (Number.isNaN(t)) {
        return acc;
      }
      const age = now - t;
      if (age < 0 || age > WINDOW_MS) {
        return acc;
      }
      return acc + (1 - age / WINDOW_MS);
    }, 0);
    // ~5 weighted recent updates saturates the field; clamp to 0..1.
    return Math.max(0, Math.min(1, weight / 5));
  }, [workEntries]);

  // ── Routing readiness ("the product notices you") ──
  // Derived from REAL record signal (matchable tags/domain + proven liveness),
  // never a count or a meter. When unlocked, Opportunities becomes an adaptive
  // destination and a single strong match may surface ambiently below.
  const routing = useMemo(
    () =>
      builder
        ? deriveRoutingReadiness({ builder, projects, workEntries })
        : { unlocked: false, reason: "" },
    [builder, projects, workEntries],
  );

  // Mirror the unlock into the auth store so the nav can reveal "Opportunities"
  // adaptively. Not persisted — recomputed each session from the real record.
  const setRoutingUnlocked = useAuthStore((s) => s.setRoutingUnlocked);
  useEffect(() => {
    setRoutingUnlocked(routing.unlocked);
  }, [routing.unlocked, setRoutingUnlocked]);

  // ── Opportunities band (the routing payoff, inline) ──
  // Once routing unlocks, the workspace surfaces the builder's top QUALIFYING
  // Buffalo matches right here — the payoff shows up where they already are —
  // with the full set living in the /app/opportunities destination. Only the
  // real matcher's output, only qualifying matches (scarcity), never fabricated.
  const [matches, setMatches] = useState<Match[]>([]);
  useEffect(() => {
    if (!routing.unlocked || viewState !== "ready") {
      setMatches([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const token = await getAuth().currentUser?.getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/targets?limit=12", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as { matches?: Match[] };
        if (!cancelled) {
          setMatches(qualifyingMatches(data.matches ?? []));
        }
      } catch {
        // A failed match fetch simply means no band — never an error.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routing.unlocked, viewState]);

  // ── Ambient agent presence (the moat surface) ──
  // The open session subscribes to the SSE channel. On a real agent write we
  // (1) refetch so the new entry staggers in, and (2) flash the touched card.
  // The flash clears once the card settles. Live ONLY while the agent + this
  // tab run — an honest limit, never faked.
  const [agentFlash, setAgentFlash] = useState<{
    projectId?: string;
    entryId: string;
  } | null>(null);
  const [sawLiveAgentWrite, setSawLiveAgentWrite] = useState(false);
  // PRESENCE flash key for TheField behind the header. Set to the entry id of
  // the most recent REAL agent write; each distinct value fires ONE blue settle
  // across the field. Null = ambient-only (no flash). Never a pulse or loop.
  const [presenceFlashKey, setPresenceFlashKey] = useState<string | null>(null);

  useAgentPresence({
    enabled: viewState === "ready" && Boolean(builder),
    onWrite: useCallback(
      (event: PresenceFlash) => {
        setSawLiveAgentWrite(true);
        setAgentFlash({
          ...(event.projectId ? { projectId: event.projectId } : {}),
          entryId: event.entryId,
        });
        // One honest blue settle across the field, keyed to this write.
        setPresenceFlashKey(event.entryId);
        // Pull the new entry in so it staggers into the flashing card.
        void fetchData();
      },
      [fetchData],
    ),
  });

  const onFlashSettled = useCallback((entryId: string) => {
    setAgentFlash((current) =>
      current && current.entryId === entryId ? null : current,
    );
  }, []);

  // ── Recognition: "the product notices you." Only surfaces what is REAL —
  // an agent actually wrote, a vouch actually landed. Never a meter. The most
  // recent earned milestone shows once, then becomes furniture. ──
  const recognition = useMemo<RecognitionMilestone | null>(() => {
    const agentWrote =
      sawLiveAgentWrite || log.some((e) => e.actor.kind === "agent");
    if (agentWrote) {
      return {
        id: "agent-wrote",
        message: "Your AI co-pilot is writing into your record.",
        action: { label: "See how it works", href: "/app/settings#sources" },
      };
    }
    // The routing payoff (matches + the unlock moment) is owned by the inline
    // Opportunities band below, so recognition stays out of it — say each
    // fact once.
    if (vouches.length > 0) {
      return {
        id: "first-vouch",
        message:
          "Someone vouched for your work — it travels with the record now.",
        action: { label: "See it", href: "/app/settings" },
      };
    }
    // Agent-suggested connect: surfaces ONLY off a real signal in the builder's
    // own data (a source the record could self-fill from but isn't wired yet).
    // Contextual and honest — not an always-on "connect something" nudge.
    // Settings → Connections is the manage/fallback path.
    const pointsAtGithub = projects.some(
      (p) => p.githubRepoUrl || p.evidenceBindings?.githubRepo,
    );
    if (pointsAtGithub && !builder?.githubUsername) {
      return {
        id: "connect-github",
        message:
          "Your projects point at GitHub — connect it and commits log themselves.",
        action: { label: "Connect GitHub", href: "/app/settings#sources" },
      };
    }
    const blog = projects.find(
      (p) =>
        p.projectUrl &&
        /substack\.com|medium\.com|\.ghost\.io|wordpress\.com|\/blog/i.test(
          p.projectUrl,
        ),
    );
    if (blog) {
      return {
        id: "connect-rss",
        message:
          "Looks like you publish online — auto-log new posts with a feed.",
        action: { label: "Add a feed", href: "/app/settings#sources" },
      };
    }
    return null;
  }, [
    log,
    vouches.length,
    sawLiveAgentWrite,
    projects,
    builder?.githubUsername,
  ]);

  // ── Loading / empty / error states ──
  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1000px]">
        <Skeleton variant="card" className="h-[400px]" />
      </PageShell>
    );
  }

  if (viewState === "error") {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          variant="error"
          title="Could not load"
          description="Something went wrong loading your workspace."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  setViewState("loading");
                  void fetchData();
                }}
              >
                Retry
              </Button>
              <Button asChild variant="secondary">
                <Link href="/app/settings#profile">Profile settings</Link>
              </Button>
            </div>
          }
        />
      </PageShell>
    );
  }

  if (viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Start with one piece of work"
          description="Paste something you shipped to create the work page owned by this account."
          action={{ label: "Show your work", href: "/join" }}
        />
      </PageShell>
    );
  }

  // At-a-glance counters for the record header. Factual counts, never a score
  // or a meter — thinness reads as chapter one, not a ladder.
  const lastShipped = log.reduce<Date | null>(
    (latest, e) => (latest && latest > e.date ? latest : e.date),
    builder.lastActiveAt ?? null,
  );
  const stats: RecordHeroStat[] = [
    {
      value: projects.length,
      label: projects.length === 1 ? "Project" : "Projects",
    },
    { value: log.length, label: log.length === 1 ? "Update" : "Updates" },
    { value: timeAgo(lastShipped), label: "Last shipped" },
  ];

  return (
    <PageShell contentClassName="max-w-[1000px] pb-24">
      {/* PRESENCE — the hub is its canonical home. TheField sits BEHIND the
          header: a low, living brand texture whose energy scales with the
          builder's REAL recent cadence, plus a single blue settle on each real
          agent write (presenceFlashKey). Reduced-motion + no-WebGL fall back to
          a calm static gradient (handled inside TheField). aria-hidden,
          pointer-events-none, masked to fade at the edges so copy always wins. */}
      <div className="relative -mx-4 -mt-2 mb-2 px-4 pt-2 sm:-mx-8 sm:px-8">
        <TheField intensity={recentCadence} flashKey={presenceFlashKey} />
        {/* CONTINUITY: the record shell. Navigating between the public record
            (/b/[handle], reading mode) and here (tend mode) morphs this header
            into the public identity frame — both carry VT_RECORD, one per page,
            so the record persists across the read/tend boundary instead of
            hard-cutting. TheField stays out of the morph (it sits behind). */}
        <RecordHero
          style={vtStyle(VT_RECORD)}
          className="relative z-10"
          name={builder.name}
          track={builder.track}
          location={builder.location?.city ?? "Buffalo"}
          oneLiner={builder.oneLiner}
          avatarUrl={builder.avatarUrl}
          stats={stats}
          actions={
            <>
              <Button asChild variant="ghost" leftIcon={<Settings size={16} />}>
                <Link href="/app/settings">Settings</Link>
              </Button>
              {builder.handle ? (
                <Button
                  asChild
                  variant="secondary"
                  leftIcon={<ExternalLink size={16} />}
                >
                  <Link href={`/b/${builder.handle}`}>Your public page</Link>
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  leftIcon={<ExternalLink size={16} />}
                  disabled
                  title="Set a handle in Settings to get your public page"
                >
                  Your public page
                </Button>
              )}
            </>
          }
        />
      </div>

      <div className="mt-2 flex flex-col gap-10">
        {recognition ? <RecognitionLine milestone={recognition} /> : null}

        {/* The record, project-centric — tend mode mirrors the public page. */}
        <WorkspaceProjects
          projects={projects}
          vouches={vouches}
          log={log}
          builderHandle={builder.handle ?? null}
          onChanged={() => void fetchData()}
          onNewProject={() => openNewProject("url")}
          agentFlash={agentFlash}
          onFlashSettled={onFlashSettled}
        />

        {/* Opportunities — the routing payoff, revealed inline once unlocked.
            Top qualifying matches here; the full set lives in the destination. */}
        {routing.unlocked ? (
          <section aria-label="Opportunities" className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-4">
              <p className="eyebrow">Opportunities</p>
              <Link
                href="/app/opportunities"
                className="text-[12px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                See all
              </Link>
            </div>
            {matches.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {matches.slice(0, 2).map((match) => (
                  <MatchCard
                    key={match.opportunity.id}
                    match={match}
                    recordUrl={builder.handle ? `/b/${builder.handle}` : null}
                  />
                ))}
              </div>
            ) : (
              <p className="max-w-[560px] text-[13px] leading-6 text-foreground-secondary">
                Routing&apos;s open. No qualifying Buffalo matches yet — keep
                shipping and the right ones surface here.
              </p>
            )}
          </section>
        ) : null}

        {/* Cadence — the contribution-style band, gated on a real rhythm so a
            sparse record never leads with empty squares. */}
        {velocity.activeDays >= VELOCITY_REVEAL_DAYS ? (
          <section
            aria-label="Shipping cadence"
            className="flex flex-col gap-3"
          >
            <p className="eyebrow">Cadence</p>
            <VelocityGraph
              data={velocity.days}
              size="md"
              intensity="relative"
              showMonths
              showWeekdays
            />
          </section>
        ) : null}

        {/* Demoted quick-log + the quiet "all activity" link. */}
        {projects.length > 0 ? (
          <div className="flex flex-col gap-4">
            <QuickLog
              projects={projects}
              onSaved={() => void fetchData()}
              titleRef={workComposerRef}
            />
            {log.length > 0 ? (
              <button
                type="button"
                onClick={() => setActivityOpen(true)}
                className="self-start text-[12px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                See all activity
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <AllActivityDrawer
        open={activityOpen}
        onOpenChange={setActivityOpen}
        log={log}
        projectTitleFor={(id) => (id ? projectMap.get(id)?.title : undefined)}
      />

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreated={() => void fetchData()}
        initialMode={newProjectMode}
      />

      <MobileActionDock
        actions={[
          {
            id: "new",
            label: "Add project",
            icon: <Plus size={14} />,
            onClick: () => openNewProject("url"),
            primary: true,
          },
          {
            id: "log",
            label: "Quick log",
            icon: <Plus size={14} />,
            onClick: focusWorkComposer,
          },
          {
            id: "public",
            label: "Public page",
            icon: <ExternalLink size={14} />,
            ...(builder.handle
              ? { href: `/b/${builder.handle}` }
              : { disabled: true }),
          },
        ]}
      />
    </PageShell>
  );
}
