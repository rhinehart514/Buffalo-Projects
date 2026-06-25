"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { ExternalLink, Plus, Send, Settings } from "lucide-react";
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
import { AnticipatoryHorizon } from "./components/AnticipatoryHorizon";
import { ApplicantStateBand } from "./components/ApplicantStateBand";
import { FeaturedRecord } from "./components/FeaturedRecord";
import { MemberRoomSection } from "./components/MemberRoomSection";
import { NewProjectModal } from "./components/NewProjectModal";
import {
  RecognitionLine,
  type RecognitionMilestone,
} from "./components/RecognitionLine";
import {
  RecordModeToggle,
  type RecordMode,
} from "./components/RecordModeToggle";
import { RecordPreview } from "./components/RecordPreview";
import { RecordSources } from "./components/RecordSources";
import { WorkspaceProjects } from "./components/WorkspaceProjects";
import { useAgentPresence, type PresenceFlash } from "./hooks/useAgentPresence";
import { useAppData } from "./hooks/useAppData";
import { useCohortContext } from "./hooks/useCohortContext";
import { buildWorkLog } from "./lib/workLog";

import {
  Button,
  Display,
  EmptyState,
  MaterialLayer,
  MobileActionDock,
  PageShell,
  Select,
  Skeleton,
  Textarea,
  type Match,
} from "@/components/ui-next";
import { AmbientField } from "@/components/visual/AmbientField";
import { ANIMATIONS } from "@/lib/animations";
import { VT_RECORD, vtStyle } from "@/lib/continuity";
import { curateProjects } from "@/lib/curation";
import { deriveRoutingReadiness, qualifyingMatches } from "@/lib/readiness";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/domain";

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

  // The SECOND loop: the cohort layered on the record. Most builders are
  // un-cohorted, so this resolves to a null membership (the applicant band's
  // quiet invitation) for the common path. A failed read renders nothing.
  const { context: cohortContext, loading: cohortLoading } = useCohortContext();

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectMode, setNewProjectMode] = useState<"url" | "photo">("url");
  const [activityOpen, setActivityOpen] = useState(false);
  // The one object, two modes: TEND (edit) ↔ PREVIEW (how a stranger sees it).
  const [recordMode, setRecordMode] = useState<RecordMode>("tend");
  const workComposerRef = useRef<HTMLTextAreaElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  // Polite announcement for a live agent write (the moat moment) — fired to AT
  // even on the reduced-motion path, distinct from the visual card flash.
  const [agentAnnounce, setAgentAnnounce] = useState("");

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

  // ── PRESENCE intensity (ambient half) ──
  // AmbientField behind the header lives off the builder's REAL recent cadence —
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
    // ~5 weighted recent updates saturates the field; clamp to a calm baseline
    // (0.14) .. 1. The floor is honest: it is not faked energy but a "the studio
    // is lit" baseline so a brand-new record (chapter one) opens to a place with
    // atmosphere, not a dead near-black band. More shipping still reads louder.
    return Math.max(0.14, Math.min(1, weight / 5));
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
        const res = await fetch("/api/opportunities?limit=12", {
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
  // PRESENCE flash key for AmbientField behind the header. Set to the entry id of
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
        // Announce the moat moment to assistive tech — fires regardless of the
        // visual flash / reduced motion.
        setAgentAnnounce(`Your agent added an update: ${event.title}`);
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
  // All states share the 1000px container so navigating between them never
  // reflows the column width.
  if (viewState === "loading") {
    // A structured skeleton mirroring the real composition (slim identity row +
    // statement headline + subhead + stacked project placeholders), on the
    // static atmospheric field so the surface is a place from first paint.
    return (
      <PageShell contentClassName="max-w-[1000px] md:pl-0 pb-24">
        <div
          className="relative -mx-4 -mt-6 mb-8 px-4 pb-2 pt-8 sm:-mx-8 sm:px-8"
          aria-busy
          role="status"
        >
          <AmbientField intensity={0.14} />
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-9 shrink-0 rounded-full bg-muted/70" />
              <div className="flex flex-col gap-1.5">
                <div className="h-3 w-28 rounded bg-muted/70" />
                <div className="h-2.5 w-20 rounded bg-muted/55" />
              </div>
            </div>
            <div className="h-8 w-32 rounded-control bg-muted/55" />
          </div>
          <div className="relative z-10 mt-7 flex flex-col gap-3">
            <div className="h-9 w-3/4 rounded bg-muted/70 sm:w-1/2" />
            <div className="h-3 w-40 rounded bg-muted/55" />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-card border border-border bg-card p-5"
            >
              <div className="h-4 w-1/3 rounded bg-muted/70" />
              <div className="mt-3 h-2 w-24 rounded-full bg-muted/55" />
              <div className="mt-4 h-3 w-2/3 rounded bg-muted/55" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading your record…</span>
      </PageShell>
    );
  }

  if (viewState === "error") {
    return (
      <PageShell contentClassName="max-w-[1000px] md:pl-0">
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
    // Chapter one — not an empty form. The atmospheric shell + an editorial
    // invitation, so even a brand-new account opens to a lit place.
    return (
      <PageShell contentClassName="max-w-[1000px] md:pl-0 pb-24">
        <div className="relative -mx-4 -mt-6 px-4 pb-12 pt-16 sm:-mx-8 sm:px-8">
          <AmbientField intensity={0.18} />
          <div className="relative z-10 flex flex-col items-start gap-5">
            <Display as="h1" size="md">
              Start with one piece of work
            </Display>
            <p className="max-w-[48ch] text-[15px] leading-7 text-foreground-secondary">
              Paste something you shipped — a repo, a live link, a doc, or a
              plain description — and it becomes the first project on the record
              you can send. Your record grows every time you log work.
            </p>
            <Button asChild size="lg" leftIcon={<Plus size={16} />}>
              <Link href="/join">Show your work</Link>
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  // The focal — the strongest piece of work, the thing the studio opens on.
  // Mirror the public record + WorkspaceProjects: the explicitly featured
  // project, else the strongest foreground one. When it resolves, it LOOMS as
  // the featured RecordCard above everything and is dropped from the list below
  // so it never renders twice.
  const { featured: curatedFeatured, foreground } = curateProjects(projects);
  const focalProject: Project | null = curatedFeatured ?? foreground[0] ?? null;
  const focalEntries = focalProject
    ? log.filter((e) => e.projectId === focalProject.id)
    : [];
  const focalHasAgent = focalEntries.some((e) => e.actor.kind === "agent");
  const trackLabel = builder.track
    ? builder.track.charAt(0).toUpperCase() + builder.track.slice(1)
    : "";
  const meta = [trackLabel, builder.location?.city ?? "Buffalo"]
    .filter(Boolean)
    .join(" · ");

  // The quiet subhead under the focal headline — counts demoted to one line,
  // computed from the same per-project liveness the cards use. Pluralization-safe.
  const projectCount = projects.length;
  const liveCount = projects.filter(
    (p) => p.projectUrlStatus === "live",
  ).length;
  const subhead =
    projectCount > 0
      ? `${projectCount} ${projectCount === 1 ? "project" : "projects"} in motion${
          liveCount > 0 ? ` · ${liveCount} live` : ""
        }`
      : "Your record starts with one project";

  // Real source connection state, derived from the builder's own data. MCP + CLI
  // ride the one API key, so they share a single `agentConnected` truth.
  const githubConnected = Boolean(builder.githubUsername);
  const agentConnected = Boolean(builder.hasApiKey);

  const handleCopyPublicLink = async () => {
    if (!builder.handle) {
      return;
    }
    try {
      const url = `${window.location.origin}/b/${builder.handle}`;
      await navigator.clipboard.writeText(url);
      toast.success("Public link copied");
    } catch {
      toast.error("Could not copy link");
    }
  };

  return (
    <PageShell contentClassName="max-w-[1000px] md:pl-0 pb-24">
      {/* PRESENCE — the hub is its canonical home. AmbientField sits BEHIND the
          header: a low, living brand texture whose energy scales with the
          builder's REAL recent cadence, plus a single blue settle on each real
          agent write (presenceFlashKey). Reduced-motion + no-WebGL fall back to
          a calm static gradient (handled inside AmbientField). aria-hidden,
          pointer-events-none, masked to fade at the edges so copy always wins. */}
      <div
        className="relative -mx-4 -mt-6 mb-4 px-4 pb-14 pt-8 sm:-mx-8 sm:px-8"
        style={vtStyle(VT_RECORD)}
      >
        <AmbientField intensity={recentCadence} flashKey={presenceFlashKey} />

        {/* CONTINUITY: the record shell carries VT_RECORD (one per page) so the
            inside (tend) morphs into the public identity frame (read) across the
            boundary. AmbientField stays behind the morph.

            IDENTITY RIBBON — quiet by design: who you are sits as a low line so
            it never competes with the focal. The old grid-of-equals (a big
            "Your record" head over a three-up MetricTile band) is gone; the
            studio opens on the WORK, not a stat grid. */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {builder.avatarUrl ? (
              <img
                src={builder.avatarUrl}
                alt=""
                className="size-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-semibold text-foreground-secondary"
              >
                {builder.name.trim().charAt(0).toUpperCase() || "?"}
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-foreground">
                {builder.name}
              </span>
              {meta ? (
                <span className="block truncate text-[12px] text-foreground-secondary">
                  {meta}
                </span>
              ) : null}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* The primary object-level control: tend vs preview. */}
            <RecordModeToggle mode={recordMode} onChange={setRecordMode} />
            {/* Send appears ONLY in preview mode — copy the public link. */}
            {recordMode === "preview" ? (
              builder.handle ? (
                <Button
                  size="sm"
                  leftIcon={<Send size={14} />}
                  onClick={() => void handleCopyPublicLink()}
                >
                  Send
                </Button>
              ) : (
                <Button
                  size="sm"
                  leftIcon={<Send size={14} />}
                  disabled
                  title="Set a handle in Settings to get your public page"
                >
                  Send
                </Button>
              )
            ) : null}
            {/* Settings demoted to a quiet icon-only control. */}
            <Button
              asChild
              variant="ghost"
              size="icon-sm"
              aria-label="Settings"
            >
              <Link href="/app/settings">
                <Settings size={16} />
              </Link>
            </Button>
          </div>
        </div>

        {/* THE FOCAL HEADLINE — the editorial statement the studio opens on.
            One monumental line, hierarchy from size/weight/space (not color),
            with the counts demoted to one quiet subhead beneath it. Tend-only:
            preview foregrounds the public identity instead. */}
        {recordMode === "tend" ? (
          <div className="relative z-10 mt-6 flex flex-wrap items-baseline gap-x-3">
            <h1 className="text-[15px] font-medium text-foreground-secondary">
              Where your work is at
            </h1>
            <p className="text-[13px] text-foreground-tertiary">{subhead}</p>
          </div>
        ) : null}

        {/* THE FOCAL — the one monumental thing. The strongest work looms here
            as the featured RecordCard; you open to a studio, not a task list.
            Its own disclosure reveals the recent work in place; "Open project"
            deep-links to the project's full tend surface, morphing via the
            shared vt-project name. Only in tend mode — preview shows the public
            face below. */}
        {recordMode === "tend" && focalProject ? (
          <div className="relative z-10 mt-6">
            <FeaturedRecord
              project={focalProject}
              entries={focalEntries}
              hasAgentActivity={focalHasAgent}
              builder={{
                name: builder.name,
                ...(builder.avatarUrl ? { avatarUrl: builder.avatarUrl } : {}),
              }}
            />
          </div>
        ) : null}
      </div>

      {/* The body turns around as ONE object: tend (edit) ↔ preview (send). The
          identity bar + headline stay mounted above; only this region morphs. */}
      <AnimatePresence mode="wait" initial={false}>
        {recordMode === "tend" ? (
          <m.div
            key="tend"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={ANIMATIONS.transition.micro}
            className="flex flex-col gap-16"
          >
            {recognition ? <RecognitionLine milestone={recognition} /> : null}

            {/* The record, project-centric. The focal owns the featured slot, so
                this surface drops it and lists the REST. */}
            <WorkspaceProjects
              projects={projects}
              vouches={vouches}
              log={log}
              builderHandle={builder.handle ?? null}
              onChanged={() => void fetchData()}
              onNewProject={() => openNewProject("url")}
              agentFlash={agentFlash}
              onFlashSettled={onFlashSettled}
              focalProjectId={focalProject?.id ?? null}
            />

            {/* Sources — first-class proof the record fills itself, bound to
                REAL connection state. */}
            {projects.length > 0 ? (
              <RecordSources
                evidenceTrack={builder.evidenceTrack}
                githubConnected={githubConnected}
                agentConnected={agentConnected}
                hasSiteUrl={projects.some((p) => Boolean(p.projectUrl))}
              />
            ) : null}

            {/* The cohort — the SECOND loop, layered on the record. Most
                builders are un-cohorted, so the honest default is the
                applicant band's quiet invitation. Once matched/active, the
                member room takes its place. A failed/absent read renders
                nothing; loading shows a single Skeleton, never broken prose. */}
            {cohortLoading ? (
              <Skeleton variant="block" className="rounded-card" />
            ) : cohortContext &&
              (cohortContext.membership?.status === "matched" ||
                cohortContext.membership?.status === "active") ? (
              <MemberRoomSection
                context={cohortContext}
                selfBuilderId={builder.uid}
              />
            ) : cohortContext ? (
              <ApplicantStateBand membership={cohortContext.membership} />
            ) : null}

            {/* The anticipatory horizon — the forward-pointing layer. Always
                present (it's anticipation): real qualifying matches when routing
                unlocks, an honest threshold teaser when not, and a progressive
                map of what the work unlocks next (sources → matching →
                witnessed). Past/shipped projects keep earning here, so retired
                work never goes cold. */}
            <AnticipatoryHorizon
              matches={matches}
              routingUnlocked={routing.unlocked}
              routingReason={routing.reason}
              githubConnected={githubConnected}
              agentConnected={agentConnected}
              hasVouch={vouches.length > 0}
              completedCount={
                projects.filter(
                  (p) => p.stage === "launching" || p.stage === "scaling",
                ).length
              }
              builderHandle={builder.handle ?? null}
              evidenceTrack={builder.evidenceTrack}
              hasSiteUrl={projects.some((p) => Boolean(p.projectUrl))}
            />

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
          </m.div>
        ) : (
          <m.div
            key="preview"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={ANIMATIONS.transition.micro}
          >
            <RecordPreview builder={builder} projects={projects} log={log} />
          </m.div>
        )}
      </AnimatePresence>

      {/* The moat moment, announced to assistive tech — a polite live region so
          a screen-reader user is told when their agent writes into the record,
          even though the visual flash is silent. */}
      <span aria-live="polite" className="sr-only">
        {agentAnnounce}
      </span>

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
