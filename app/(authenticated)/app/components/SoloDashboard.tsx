"use client";

import {
  ArrowUpRight,
  Check,
  Circle,
  ExternalLink,
  FileText,
  Fingerprint,
  GitCommit,
  Link2,
  PenLine,
  Plus,
  Send,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import {
  Button,
  MetricTile,
  PageHeader,
  PageShell,
  Surface,
} from "@/components/ui-next";
import type {
  Builder,
  Campaign,
  Launch,
  Milestone,
  Opportunity,
  ProjectUpdate,
  Project,
  ResponseEvent,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";

interface SoloDashboardProps {
  builder: Builder;
  milestones: Milestone[];
  opportunities: Opportunity[];
  projects?: Project[];
  launches?: Launch[];
  campaigns?: Campaign[];
  responseEvents?: ResponseEvent[];
  projectUpdates?: ProjectUpdate[];
  vouches?: Vouch[];
  workEntries?: WorkEntry[];
  justConnectedGithub?: boolean;
  onProjectsUpdated?: (projects: Project[]) => void;
}

interface ReadinessItem {
  label: string;
  description: string;
  done: boolean;
  href?: string;
  action?: "copy-vouch-link";
}

type EvidenceEvent = {
  id: string;
  Icon: LucideIcon;
  label: string;
  detail?: string;
  time: string;
  ts: number;
};

function relativeTime(d: Date | string | undefined | null): string {
  if (!d) {
    return "recently";
  }
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) {
    return "recently";
  }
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
    return `${day} days ago`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function dateToTime(value: Date | string | undefined | null): number {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function getReadinessItems(args: {
  builder: Builder;
  projects: Project[];
  workEntries: WorkEntry[];
  vouches: Vouch[];
}): ReadinessItem[] {
  const { builder, projects, workEntries, vouches } = args;
  return [
    {
      label: "Name the work",
      description: "A clear identity and one-line builder claim.",
      done: Boolean(builder.name && (builder.oneLiner || builder.bio)),
      href: "/app/profile",
    },
    {
      label: "Add one project",
      description: "A project, repo, live URL, or shipped piece of work.",
      done: projects.length > 0,
      href: "/app/projects/new",
    },
    {
      label: "Show recent motion",
      description: "A work log entry, commit, milestone, or release.",
      done: workEntries.length > 0,
      href: "/app/log",
    },
    {
      label: "Add a witness",
      description: "One vouch from someone who saw the work happen.",
      done: vouches.length > 0,
      action: "copy-vouch-link",
    },
    {
      label: "Make it visible",
      description: "A public or link-shareable page.",
      done: builder.privacy !== "private",
      href: "/app/settings",
    },
  ];
}

function buildEvidenceFeed(args: {
  workEntries: WorkEntry[];
  vouches: Vouch[];
  projects: Project[];
  milestones: Milestone[];
}): EvidenceEvent[] {
  const events: EvidenceEvent[] = [];

  for (const entry of args.workEntries.slice(0, 12)) {
    const ts = dateToTime(entry.createdAt);
    events.push({
      id: `work-${entry.id}`,
      Icon: entry.source === "github_commit" ? GitCommit : PenLine,
      label:
        entry.title ||
        (entry.source === "github_commit" ? "Commit captured" : "Work logged"),
      detail:
        entry.githubData?.repoName || entry.annotation || "Evidence attached",
      time: relativeTime(entry.createdAt),
      ts,
    });
  }

  for (const project of args.projects.slice(0, 6)) {
    events.push({
      id: `project-${project.id}`,
      Icon: FileText,
      label: `${project.title} added`,
      detail: project.description || "Project page source",
      time: relativeTime(project.createdAt),
      ts: dateToTime(project.createdAt),
    });
  }

  for (const vouch of args.vouches.slice(0, 6)) {
    events.push({
      id: `vouch-${vouch.id}`,
      Icon: UserCheck,
      label: `${vouch.authorName ?? "Someone"} vouched for the work`,
      detail: vouch.text || vouch.relationship || "Witness signal",
      time: relativeTime(vouch.createdAt),
      ts: dateToTime(vouch.createdAt),
    });
  }

  for (const milestone of args.milestones.slice(0, 4)) {
    events.push({
      id: `milestone-${milestone.id}`,
      Icon: ShieldCheck,
      label: `Milestone submitted${milestone.week ? `, week ${milestone.week}` : ""}`,
      detail: "Progress made explicit",
      time: relativeTime(milestone.createdAt),
      ts: dateToTime(milestone.createdAt),
    });
  }

  return events.sort((a, b) => b.ts - a.ts).slice(0, 8);
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

export function SoloDashboard({
  builder,
  projects = [],
  launches = [],
  campaigns = [],
  projectUpdates = [],
  vouches = [],
  workEntries = [],
  milestones = [],
  opportunities = [],
}: SoloDashboardProps) {
  const [vouchLinkCopied, setVouchLinkCopied] = useState(false);
  const [vouchLinkLoading, setVouchLinkLoading] = useState(false);

  const readinessItems = useMemo(
    () => getReadinessItems({ builder, projects, workEntries, vouches }),
    [builder, projects, workEntries, vouches],
  );
  const readinessScore = Math.round(
    (readinessItems.filter((item) => item.done).length /
      readinessItems.length) *
      100,
  );
  const evidenceFeed = useMemo(
    () => buildEvidenceFeed({ workEntries, vouches, projects, milestones }),
    [workEntries, vouches, projects, milestones],
  );
  const recentVouches = useMemo(
    () => vouches.filter((vouch) => vouch.text).slice(0, 3),
    [vouches],
  );
  const latestProject = useMemo(
    () =>
      [...projects].sort(
        (a, b) => dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt),
      )[0],
    [projects],
  );
  const activeLaunch = useMemo(
    () =>
      launches.find(
        (launch) =>
          launch.status === "launched" ||
          launch.status === "ready" ||
          launch.status === "draft",
      ) ?? null,
    [launches],
  );
  const activeProject =
    projects.find((project) => project.id === activeLaunch?.projectId) ??
    latestProject;
  const latestUpdate = activeProject
    ? projectUpdates.find((update) => update.projectId === activeProject.id)
    : projectUpdates[0];

  const handleCopyVouchLink = useCallback(async () => {
    if (vouchLinkLoading) {
      return;
    }
    setVouchLinkLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/builder/me/vouch-tokens", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ note: "Page send readiness" }),
      });
      if (!res.ok) {
        throw new Error("Failed to create vouch link");
      }
      const data = (await res.json()) as { url: string };
      await navigator.clipboard.writeText(data.url);
      setVouchLinkCopied(true);
      setTimeout(() => setVouchLinkCopied(false), 2200);
    } catch {
      toast.error("Couldn't generate vouch link. Try again.");
    } finally {
      setVouchLinkLoading(false);
    }
  }, [vouchLinkLoading]);

  const publicHref = builder.handle ? `/b/${builder.handle}` : "/app/profile";
  const nextItem = readinessItems.find((item) => !item.done);
  const commandTitle =
    projects.length === 0
      ? "Start with one project."
      : readinessScore >= 80
        ? "Your proof page is ready to share."
        : "Improve the proof behind your profile.";
  const commandDescription =
    projects.length === 0
      ? "Tell Buffalo what you built, attach one artifact, and generate a proof page worth sending."
      : readinessScore >= 80
        ? "The artifact has enough evidence to send. Share the profile, then improve it from incoming signals."
        : "The artifact exists. Buffalo will keep explaining what is missing and what should move next.";
  const primaryCommand =
    projects.length === 0
      ? {
          href: "/app/projects/new",
          label: "Add first project",
          icon: <Plus />,
        }
      : readinessScore >= 80
        ? {
            href: "/app/share",
            label: "Share profile",
            icon: <Send />,
          }
        : {
            href: activeProject
              ? `/app/projects/${activeProject.id}/readiness`
              : "/app/proof",
            label: "Improve proof",
            icon: <PenLine />,
          };
  const displayName = builder.name || "Builder";
  const statement =
    builder.oneLiner ||
    builder.bio ||
    "Turn scattered work into a profile people can inspect.";

  return (
    <PageShell contentClassName="max-w-[1320px] pb-28 pt-6 sm:pt-10">
      <PageHeader
        eyebrow="Proof Studio"
        title={commandTitle}
        description={commandDescription}
        actions={
          <>
            <PrimaryAction
              href={primaryCommand.href}
              icon={primaryCommand.icon}
            >
              {primaryCommand.label}
            </PrimaryAction>
            <SecondaryAction href={publicHref} icon={<ExternalLink />}>
              Open page
            </SecondaryAction>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <ArtifactFrame
          builder={builder}
          displayName={displayName}
          statement={statement}
          publicHref={publicHref}
          activeProject={activeProject}
          projectsCount={projects.length}
          launchesCount={launches.length}
          campaignsCount={campaigns.length}
          readinessScore={readinessScore}
          nextText={
            nextItem
              ? `Next: ${nextItem.label.toLowerCase()}.`
              : activeLaunch
                ? `Next update: ${latestUpdate?.title ?? "add a proof update"}.`
                : "This profile has enough proof to share."
          }
        />

        <AssistantRail
          items={readinessItems}
          copied={vouchLinkCopied}
          loading={vouchLinkLoading}
          onCopyVouchLink={() => void handleCopyVouchLink()}
          score={readinessScore}
          publishState={builder.privacy === "private" ? "Private" : "Shareable"}
          nextAction={nextItem?.label ?? "Share profile"}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <EvidenceStream events={evidenceFeed} />
        <aside className="space-y-5">
          <WitnessPanel
            vouches={recentVouches}
            copied={vouchLinkCopied}
            loading={vouchLinkLoading}
            onCopyVouchLink={() => void handleCopyVouchLink()}
          />
          <SignalCard
            icon={<ShieldCheck />}
            title="Share signals"
            value={opportunities.length.toString()}
            body="Views, clicks, vouches, and feedback belong here after the profile starts traveling."
            href="/app/signals"
            action="Review signals"
          />
        </aside>
      </div>
      <ComposerBar href={primaryCommand.href} label={primaryCommand.label} />
    </PageShell>
  );
}

function ArtifactFrame({
  builder,
  displayName,
  statement,
  publicHref,
  activeProject,
  projectsCount,
  launchesCount,
  campaignsCount,
  readinessScore,
  nextText,
}: {
  builder: Builder;
  displayName: string;
  statement: string;
  publicHref: string;
  activeProject?: Project;
  projectsCount: number;
  launchesCount: number;
  campaignsCount: number;
  readinessScore: number;
  nextText: string;
}) {
  return (
    <Surface as="section" variant="raised" radius="xl" padding="md">
      <div className="overflow-hidden rounded-[28px] border border-glass-border bg-background">
        <div className="flex items-center justify-between border-b border-glass-border px-4 py-3">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-foreground-secondary/35" />
            <span className="h-2.5 w-2.5 rounded-full bg-foreground-secondary/25" />
            <span className="h-2.5 w-2.5 rounded-full bg-foreground-secondary/15" />
          </div>
          <span className="max-w-[280px] truncate font-mono text-[12px] text-foreground-secondary">
            buffaloprojects.com/b/{builder.handle || "your-handle"}
          </span>
        </div>
        <div className="p-5 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[20px] border border-glass-border bg-glass-fill-elevated text-xl font-semibold text-foreground">
              {builder.avatarUrl ? (
                <img
                  src={builder.avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[28px] font-semibold tracking-normal text-foreground">
                  {displayName}
                </h2>
                <span className="rounded-full border border-glass-border bg-glass-fill px-3 py-1 text-[12px] font-medium text-foreground-secondary">
                  {readinessScore >= 80
                    ? "Ready to share"
                    : "Proof in progress"}
                </span>
              </div>
              <p className="mt-2 max-w-[680px] text-[16px] leading-7 text-foreground-secondary">
                {statement}
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <MetricTile value={projectsCount} label="Projects" />
                <MetricTile value={launchesCount} label="Share states" />
                <MetricTile value={campaignsCount} label="Signals" />
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
            <Surface
              variant="ghost"
              radius="lg"
              padding="lg"
              className="border-glass-border bg-surface-elevated"
            >
              <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-foreground-secondary">
                Featured proof packet
              </p>
              <h3 className="mt-3 text-[24px] font-semibold text-foreground">
                {activeProject?.title || "No project attached yet"}
              </h3>
              <p className="mt-3 min-h-[52px] text-[14px] leading-6 text-foreground-secondary">
                {activeProject?.description ||
                  "Start with one project, repo, live URL, case study, or shipped piece of work. This is the moment the page stops being a bio."}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <SecondaryAction href="/app/projects" icon={<Link2 />}>
                  Review project
                </SecondaryAction>
                <SecondaryAction href="/app/log" icon={<PenLine />}>
                  Add proof
                </SecondaryAction>
                <SecondaryAction href={publicHref} icon={<ExternalLink />}>
                  Preview
                </SecondaryAction>
              </div>
            </Surface>

            <Surface variant="solid" radius="lg" padding="lg">
              <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-foreground-secondary">
                Readiness
              </p>
              <div className="mt-4 flex items-end gap-2">
                <span className="text-[52px] font-semibold leading-none text-foreground">
                  {readinessScore}
                </span>
                <span className="pb-1 text-[15px] text-foreground-secondary">
                  %
                </span>
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-glass-fill-elevated">
                <div
                  className="h-full rounded-full bg-foreground transition-all duration-700"
                  style={{ width: `${readinessScore}%` }}
                />
              </div>
              <p className="mt-4 text-[13px] leading-5 text-foreground-secondary">
                {nextText}
              </p>
            </Surface>
          </div>
        </div>
      </div>
    </Surface>
  );
}

function AssistantRail({
  items,
  copied,
  loading,
  onCopyVouchLink,
  score,
  publishState,
  nextAction,
}: {
  items: ReadinessItem[];
  copied: boolean;
  loading: boolean;
  onCopyVouchLink: () => void;
  score: number;
  publishState: string;
  nextAction: string;
}) {
  const missing = items.filter((item) => !item.done);
  return (
    <Surface
      as="aside"
      variant="glass"
      radius="xl"
      padding="lg"
      className="h-fit xl:sticky xl:top-24"
    >
      <div className="flex items-center gap-3">
        <Surface
          variant="solid"
          radius="sm"
          padding="none"
          className="flex h-9 w-9 items-center justify-center rounded-2xl text-foreground"
        >
          <Fingerprint size={18} strokeWidth={1.5} />
        </Surface>
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">
            Buffalo Assistant
          </h2>
          <p className="text-[12px] text-foreground-secondary">
            What is missing and what to do next.
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-2">
        <AssistantLine label="Readiness" value={`${score}%`} />
        <AssistantLine label="Publish state" value={publishState} />
        <AssistantLine label="Suggested next action" value={nextAction} />
      </div>
      <div className="mt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
          Missing proof
        </p>
        <div className="mt-2 space-y-2">
          {(missing.length > 0 ? missing : items.slice(0, 2)).map((item) => (
            <ReadinessRow
              key={item.label}
              item={item}
              copied={copied}
              loading={loading}
              onCopyVouchLink={onCopyVouchLink}
            />
          ))}
        </div>
      </div>
    </Surface>
  );
}

function AssistantLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] border border-glass-border bg-background/60 px-4 py-3">
      <p className="text-[11px] uppercase tracking-[0.12em] text-foreground-secondary">
        {label}
      </p>
      <p className="mt-1 text-[13px] font-medium text-foreground">{value}</p>
    </div>
  );
}

function ComposerBar({ href, label }: { href: string; label: string }) {
  return (
    <div className="fixed inset-x-0 bottom-4 z-40 px-4 md:left-24">
      <Link
        href={href}
        className="mx-auto flex min-h-[58px] max-w-[760px] items-center gap-3 rounded-[24px] border border-glass-border-strong bg-background/90 px-4 py-3 shadow-2xl shadow-black/15 backdrop-blur-xl transition-colors hover:border-foreground/20"
      >
        <span className="min-w-0 flex-1 text-[14px] text-foreground-secondary">
          Add proof, paste an update, or ask Buffalo to improve this artifact.
        </span>
        <span className="hidden shrink-0 text-[13px] font-medium text-foreground sm:inline">
          {label}
        </span>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
          <Send size={16} strokeWidth={1.8} />
        </span>
      </Link>
    </div>
  );
}

function ReadinessRow({
  item,
  copied,
  loading,
  onCopyVouchLink,
}: {
  item: ReadinessItem;
  copied: boolean;
  loading: boolean;
  onCopyVouchLink: () => void;
}) {
  const icon = item.done ? (
    <Check size={13} strokeWidth={2} />
  ) : (
    <Circle size={13} strokeWidth={1.5} />
  );
  const content = (
    <>
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
          item.done
            ? "border-success/20 bg-success/10 text-success"
            : "border-glass-border-strong text-foreground-secondary"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-foreground">
          {item.action === "copy-vouch-link" && copied
            ? "Vouch link copied"
            : item.action === "copy-vouch-link" && loading
              ? "Creating vouch link"
              : item.label}
        </span>
        <span className="mt-0.5 block text-[12px] leading-5 text-foreground-secondary">
          {item.description}
        </span>
      </span>
      {!item.done && <ArrowUpRight size={14} strokeWidth={1.5} />}
    </>
  );

  if (item.action === "copy-vouch-link" && !item.done) {
    return (
      <Surface
        as="button"
        type="button"
        onClick={onCopyVouchLink}
        disabled={loading}
        variant="solid"
        radius="md"
        padding="sm"
        interactive
        className="flex w-full items-start gap-3 text-left"
      >
        {content}
      </Surface>
    );
  }

  if (item.href && !item.done) {
    return (
      <Surface
        as={Link}
        href={item.href}
        variant="solid"
        radius="md"
        padding="sm"
        interactive
        className="flex w-full items-start gap-3 text-left"
      >
        {content}
      </Surface>
    );
  }

  return (
    <Surface
      variant="solid"
      radius="md"
      padding="sm"
      className="flex w-full items-start gap-3 text-left"
    >
      {content}
    </Surface>
  );
}

function EvidenceStream({ events }: { events: EvidenceEvent[] }) {
  return (
    <Surface as="section" variant="raised" radius="xl" padding="lg">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">
            Recent proof
          </h2>
          <p className="mt-1 text-[13px] text-foreground-secondary">
            The updates and proof behind the page.
          </p>
        </div>
        <SecondaryAction href="/app/log" icon={<PenLine />}>
          Capture
        </SecondaryAction>
      </div>

      {events.length > 0 ? (
        <div className="mt-5 divide-y divide-glass-border">
          {events.map((event) => (
            <div key={event.id} className="flex items-start gap-3 py-3">
              <Surface
                variant="solid"
                radius="sm"
                padding="none"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-foreground-secondary"
              >
                <event.Icon size={15} strokeWidth={1.5} />
              </Surface>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {event.label}
                </p>
                {event.detail && (
                  <p className="mt-0.5 line-clamp-1 text-[12px] text-foreground-secondary">
                    {event.detail}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-[12px] text-foreground-secondary/80">
                {event.time}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <Surface
          variant="solid"
          radius="md"
          padding="lg"
          className="mt-5 text-center"
        >
          <p className="text-[13px] text-foreground-secondary">
            Nothing has been captured yet. Add one piece of work so the page has
            something to show.
          </p>
          <PrimaryAction href="/app/log" icon={<PenLine />} className="mt-4">
            Add first update
          </PrimaryAction>
        </Surface>
      )}
    </Surface>
  );
}

function WitnessPanel({
  vouches,
  copied,
  loading,
  onCopyVouchLink,
}: {
  vouches: Vouch[];
  copied: boolean;
  loading: boolean;
  onCopyVouchLink: () => void;
}) {
  return (
    <Surface as="section" variant="raised" radius="xl" padding="lg">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">Vouches</h2>
          <p className="mt-1 text-[13px] text-foreground-secondary">
            Trust comes from people who saw the work happen.
          </p>
        </div>
        <Button
          type="button"
          onClick={onCopyVouchLink}
          disabled={loading}
          variant="secondary"
          size="sm"
        >
          <Send size={14} strokeWidth={1.5} />
          {copied ? "Copied" : loading ? "Creating" : "Request"}
        </Button>
      </div>

      {vouches.length > 0 ? (
        <div className="mt-4 space-y-3">
          {vouches.map((vouch) => (
            <Surface key={vouch.id} variant="solid" radius="md" padding="md">
              <p className="line-clamp-3 text-[13px] leading-5 text-foreground">
                &quot;{vouch.text}&quot;
              </p>
              <p className="mt-3 text-[12px] text-foreground-secondary">
                {vouch.authorName ?? "Anonymous"}
                {vouch.authorRole ? `, ${vouch.authorRole}` : ""}
              </p>
            </Surface>
          ))}
        </div>
      ) : (
        <Surface variant="solid" radius="md" padding="md" className="mt-4">
          <p className="text-[13px] leading-5 text-foreground-secondary">
            One specific vouch can change the page from self-reported to seen by
            someone real.
          </p>
        </Surface>
      )}
    </Surface>
  );
}

function SignalCard({
  icon,
  title,
  value,
  body,
  href,
  action,
}: {
  icon: ReactNode;
  title: string;
  value: string;
  body: string;
  href: string;
  action: string;
}) {
  return (
    <Surface as="section" variant="raised" radius="xl" padding="lg">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">{title}</h2>
          <p className="mt-3 text-[44px] font-semibold leading-none text-foreground">
            {value}
          </p>
        </div>
        <Surface
          variant="solid"
          radius="sm"
          padding="none"
          className="flex h-9 w-9 items-center justify-center rounded-2xl text-foreground-secondary [&_svg]:h-4 [&_svg]:w-4"
        >
          {icon}
        </Surface>
      </div>
      <p className="mt-4 text-[13px] leading-5 text-foreground-secondary">
        {body}
      </p>
      <Link
        href={href}
        className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-colors hover:text-foreground-secondary"
      >
        {action}
        <ArrowUpRight size={14} strokeWidth={1.5} />
      </Link>
    </Surface>
  );
}

function PrimaryAction({
  href,
  icon,
  children,
  className = "",
}: {
  href: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Button asChild className={className}>
      <Link href={href}>
        {icon}
        {children}
      </Link>
    </Button>
  );
}

function SecondaryAction({
  href,
  icon,
  children,
}: {
  href: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Button asChild variant="secondary">
      <Link href={href}>
        {icon}
        {children}
      </Link>
    </Button>
  );
}
