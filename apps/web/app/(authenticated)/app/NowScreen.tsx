"use client";

import {
  AlertTriangle,
  Bot,
  ExternalLink,
  Plug,
  Send,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  CurrentProofObjectCard,
  NextMovePanel,
  PacketPathPanel,
  ProofQueue,
  RecentProofPanel,
  SignalSnapshot,
  type NextMoveSuggestion,
  type PacketPathStep,
  type ProofEditDraft,
} from "./components/NowPanels";
import { ProfileViewsWidget } from "./components/ProfileViewsWidget";
import {
  deriveReadiness,
  entriesForProject,
  milestonesForProject,
  nextBestAction,
  vouchesForProject,
} from "./components/proof-model";
import { ScoreCard } from "./components/ScoreCard";
import { useAppData } from "./hooks/useAppData";

import {
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  ProjectComposer,
  Skeleton,
  type ComposerModel,
  type ProjectComposerAction,
  type ProjectComposerMode,
} from "@/components/ui-next";
import { CoachDraftsPanel } from "@/components/workspace/CoachDraftsPanel";
import { getIdToken } from "@/lib/getIdToken";
import type { Builder, Project, Vouch, WorkEntry } from "@/types/accelerator";

function dateToTime(value: Date | string | undefined | null): number {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function readinessScore(args: {
  builder: Builder;
  projects: Project[];
  workEntries: WorkEntry[];
  vouches: Vouch[];
}) {
  const checks = [
    Boolean(args.builder.name && (args.builder.oneLiner || args.builder.bio)),
    args.projects.length > 0,
    args.workEntries.length > 0,
    args.vouches.length > 0,
    args.builder.privacy !== "private",
  ];
  return Math.round(
    (checks.filter(Boolean).length / Math.max(checks.length, 1)) * 100,
  );
}

function buildSuggestions(args: {
  builder: Builder;
  projects: Project[];
  workEntries: WorkEntry[];
  vouches: Vouch[];
}): NextMoveSuggestion[] {
  const suggestions: NextMoveSuggestion[] = [];

  if (args.projects.length === 0) {
    suggestions.push({
      id: "project",
      label: "Drop your first receipt",
      body: "Start with one repo, live URL, screenshot, metric, vouch, or rough note. The page should grow from proof, not profile fields.",
      href: "/app/projects/new",
      action: "Start proof",
    });
  }

  if (args.workEntries.length === 0) {
    suggestions.push({
      id: "raw-work",
      label: "Capture what shipped",
      body: "Paste what changed today. Buffalo will turn the receipt into a project update with source context.",
      href: "/app",
      action: "Drop receipt",
    });
  }

  if (!args.builder.githubUsername) {
    suggestions.push({
      id: "github",
      label: "Connect a work source",
      body: "GitHub, live URLs, commerce, writing, and outside validation should feed receipts into the project queue automatically.",
      href: "/app/settings",
      action: "Open settings",
    });
  }

  if (args.vouches.length === 0) {
    suggestions.push({
      id: "vouch",
      label: "Add one human witness",
      body: "A specific vouch turns a claim from self-reported into observed evidence.",
      href: "/app",
      action: "Open composer",
    });
  }

  if (args.projects.length > 0 && args.builder.privacy === "private") {
    suggestions.push({
      id: "visibility",
      label: "Make the project usable",
      body: "Your work exists, but it is not ready to travel until the page is public or link-shareable.",
      href: "/app/settings",
      action: "Review privacy",
    });
  }

  return suggestions.slice(0, 4);
}

function activeProject(projects: Project[]) {
  return [...projects].sort(
    (a, b) => dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt),
  )[0];
}

function scoreDecayNotice(
  builder: Builder,
): { daysSinceActive: number } | null {
  const decayAt = dateToTime(builder.scoreDecayedAt);
  if (!decayAt) {
    return null;
  }
  const daysSinceDecay = Math.floor((Date.now() - decayAt) / 86_400_000);
  if (daysSinceDecay > 14) {
    return null;
  }
  const lastActiveAt = dateToTime(builder.lastActiveAt);
  return {
    daysSinceActive: lastActiveAt
      ? Math.floor((Date.now() - lastActiveAt) / 86_400_000)
      : 0,
  };
}

function projectEvidenceCount({
  project,
  workEntryCount,
  vouchCount,
}: {
  project: Project;
  workEntryCount: number;
  vouchCount: number;
}) {
  return (
    workEntryCount +
    vouchCount +
    (project.projectUrl ? 1 : 0) +
    (project.githubRepoUrl ? 1 : 0) +
    (project.metricLabel && project.metricValue ? 1 : 0) +
    (project.proofStatements?.length ?? 0) +
    (project.skillEvidence?.length ?? 0)
  );
}

function pluralize(value: number, label: string) {
  return `${value} ${label}${value === 1 ? "" : "s"}`;
}

function buildPacketPathSteps({
  project,
  pendingDrafts,
  capturedUpdates,
  evidenceCount,
  missingGaps,
  mediumGaps,
}: {
  project: Project | undefined;
  pendingDrafts: number;
  capturedUpdates: number;
  evidenceCount: number;
  missingGaps: number;
  mediumGaps: number;
}): PacketPathStep[] {
  const projectPath = project ? `/app/${project.id}` : null;
  const shareable =
    project?.privacy === "link" || project?.privacy === "public";
  const totalRepairItems = missingGaps + mediumGaps;

  return [
    {
      id: "capture",
      label: "Receipts",
      detail:
        pendingDrafts > 0
          ? `${pluralize(pendingDrafts, "draft")} waiting in the project queue.`
          : capturedUpdates > 0
            ? `${pluralize(capturedUpdates, "update")} already captured.`
            : "Ready for the first repo, link, metric, screenshot, vouch, or work note.",
      href: "/app",
      state: pendingDrafts > 0 || capturedUpdates > 0 ? "ready" : "active",
    },
    {
      id: "compile",
      label: "Proof",
      detail: project
        ? evidenceCount > 0
          ? `${pluralize(evidenceCount, "evidence signal")} attached to this project.`
          : "Project exists; attach an inspectable source next."
        : "No project page exists yet.",
      href: projectPath ?? "/app/projects/new",
      state:
        project && evidenceCount > 0 ? "ready" : project ? "active" : "waiting",
    },
    {
      id: "repair",
      label: "Trust gap",
      detail: project
        ? totalRepairItems > 0
          ? `${pluralize(missingGaps, "missing gap")} and ${pluralize(
              mediumGaps,
              "medium gap",
            )} to strengthen.`
          : "No major density gaps in the current scan."
        : "Gap scan starts after a project exists.",
      href: projectPath ?? "/app/projects/new",
      state: project ? (totalRepairItems > 0 ? "active" : "ready") : "waiting",
    },
    {
      id: "send",
      label: "Send",
      detail: project
        ? shareable
          ? `Visibility is ${project.privacy}; the project page can travel.`
          : "Private project. Switch to link-only before sending."
        : "Send kit starts after the project page is compiled.",
      href: projectPath ?? "/app/projects/new",
      state: project ? (shareable ? "ready" : "active") : "waiting",
    },
  ];
}

const MODELS: ComposerModel[] = [
  {
    id: "capture",
    label: "Project",
    icon: <Bot aria-hidden className="size-4" />,
    description: "Turn receipts into project proof",
  },
  {
    id: "improve",
    label: "Improve",
    icon: <ShieldCheck aria-hidden className="size-4" />,
    description: "Find weak claims",
  },
  {
    id: "use",
    label: "Use",
    icon: <Send aria-hidden className="size-4" />,
    description: "Package a project for a goal",
  },
];

export function NowScreen() {
  const searchToastShown = useRef(false);
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState<ComposerModel>(MODELS[0]!);
  const [selectedComposerMode, setSelectedComposerMode] =
    useState<ProjectComposerMode | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const {
    viewState,
    setViewState,
    builder,
    projects,
    milestones,
    workEntries,
    proofSuggestions,
    vouches,
    responseEvents,
    fetchData,
  } = useAppData();

  useEffect(() => {
    if (searchToastShown.current) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("github") === "connected") {
      toast.success("GitHub connected. New source activity will feed Now.");
      searchToastShown.current = true;
    }
    if (params.get("github") === "error") {
      toast.error("GitHub connection failed. Try again from Sources.");
      searchToastShown.current = true;
    }
  }, []);

  const handleSubmit = useCallback(
    async (value: string, model?: ComposerModel) => {
      setSubmitting(true);
      try {
        const token = await getIdToken();
        if (!token) {
          toast.error("Sign in required.");
          return;
        }
        const res = await fetch("/api/builder/proof-suggestions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            input: value,
            mode: model?.id,
          }),
        });
        if (!res.ok) {
          toast.error("Could not draft that project card.");
          return;
        }
        toast.success("Project card drafted for review.");
        setInput("");
        await fetchData();
      } catch {
        toast.error("Could not draft that project card.");
      } finally {
        setSubmitting(false);
      }
    },
    [fetchData],
  );

  const handleComposerAction = useCallback((action: ProjectComposerAction) => {
    if (action.id === "add-evidence") {
      setInput(
        "Drop a receipt for this project: repo, live URL, screenshot, metric, source note, demo, or vouch.",
      );
      return;
    }

    if (action.id === "find-gaps") {
      setSelectedModel(MODELS[1]!);
      setInput(
        "What trust gaps, privacy risks, or missing evidence would stop this project from being sent?",
      );
      return;
    }

    if (action.id === "draft-send") {
      setSelectedModel(MODELS[2]!);
      setInput(
        "Draft a concise send note using the strongest project proof, current gaps, and safest public link.",
      );
      return;
    }

    if (action.id === "publish-project") {
      setInput(
        "What needs to be true before this project proof can be published or shared link-only?",
      );
    }
  }, []);

  const patchSuggestion = useCallback(
    async (
      suggestionId: string,
      body: Record<string, unknown>,
      successMessage: string,
      errorMessage: string,
    ) => {
      setActingId(suggestionId);
      try {
        const token = await getIdToken();
        if (!token) {
          toast.error("Sign in required.");
          return;
        }
        const res = await fetch(
          `/api/builder/proof-suggestions/${suggestionId}`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
          },
        );
        if (!res.ok) {
          toast.error(errorMessage);
          return;
        }
        toast.success(successMessage);
        await fetchData();
      } catch {
        toast.error(errorMessage);
      } finally {
        setActingId(null);
      }
    },
    [fetchData],
  );

  const saveSuggestion = useCallback(
    (suggestionId: string, draft: ProofEditDraft) => {
      void patchSuggestion(
        suggestionId,
        {
          action: "edit",
          title: draft.title,
          claim: draft.claim,
          projectId: draft.projectId || "",
          evidenceUrls: draft.evidenceUrls,
          skills: draft.skills,
        },
        "Project card updated.",
        "Could not update that project card.",
      );
    },
    [patchSuggestion],
  );

  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1180px]">
        <Skeleton variant="card" className="h-[520px]" />
      </PageShell>
    );
  }

  if (viewState === "error") {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Now could not load"
          description="The project workspace could not refresh. Try once more before changing anything."
          action={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setViewState("loading");
                void fetchData();
              }}
            >
              Retry
            </Button>
          }
        />
      </PageShell>
    );
  }

  if (viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Create your project identity"
          description="The v1 flow starts with work, but Buffalo still needs a handle so the project can become public."
          action={{ label: "Finish identity", href: "/app/settings" }}
        />
      </PageShell>
    );
  }

  const score = readinessScore({ builder, projects, workEntries, vouches });
  const project = activeProject(projects);
  const suggestions = buildSuggestions({
    builder,
    projects,
    workEntries,
    vouches,
  });
  const pendingSuggestions = [...proofSuggestions]
    .filter((item) => item.status === "pending")
    .sort((a, b) => dateToTime(b.createdAt) - dateToTime(a.createdAt));
  const publicHref = builder.handle ? `/b/${builder.handle}` : "/app/settings";
  const decayNotice = scoreDecayNotice(builder);
  const projectEntries = project
    ? entriesForProject(workEntries, project.id)
    : [];
  const projectMilestones = project
    ? milestonesForProject(milestones, project.id)
    : [];
  const projectVouches = project ? vouchesForProject(vouches, project.id) : [];
  const projectReadiness = project
    ? deriveReadiness({
        project,
        milestones: projectMilestones,
        entries: projectEntries,
        vouches: projectVouches,
      })
    : [];
  const projectMissingGaps = projectReadiness.filter(
    (item) => item.level === "Missing",
  ).length;
  const projectMediumGaps = projectReadiness.filter(
    (item) => item.level === "Medium",
  ).length;
  const linkedPendingSuggestions = project
    ? pendingSuggestions.filter(
        (item) => !item.projectId || item.projectId === project.id,
      )
    : pendingSuggestions;
  const packetPathSteps = buildPacketPathSteps({
    project,
    pendingDrafts: linkedPendingSuggestions.length,
    capturedUpdates: project ? projectEntries.length : workEntries.length,
    evidenceCount: project
      ? projectEvidenceCount({
          project,
          workEntryCount: projectEntries.length,
          vouchCount: projectVouches.length,
        })
      : 0,
    missingGaps: projectMissingGaps,
    mediumGaps: projectMediumGaps,
  });
  const packetNextAction = project
    ? nextBestAction(projectReadiness)
    : "Drop one receipt so work, source activity, witnesses, and sends attach to the same project proof page.";
  const packetPrimaryHref = project
    ? `/app/${project.id}`
    : "/app/projects/new";

  return (
    <PageShell contentClassName="max-w-[1240px] pb-32">
      <PageHeader
        eyebrow="Now"
        title="Turn receipts into proof."
        description="Drop what shipped, fix the missing evidence, send the strongest link, and learn from signal. This is the builder loop in one workspace."
        actions={
          <>
            <Button asChild variant="secondary" leftIcon={<Plug />}>
              <Link href="/app/settings">Settings</Link>
            </Button>
            <Button asChild variant="secondary" leftIcon={<ExternalLink />}>
              <Link href={publicHref}>Open page</Link>
            </Button>
          </>
        }
      />

      {decayNotice ? (
        <Link
          href="/app"
          className="mb-5 flex items-center gap-3 rounded-panel border border-warning/30 bg-warning/10 px-4 py-3 transition-colors hover:bg-warning/15"
        >
          <AlertTriangle
            size={18}
            strokeWidth={1.5}
            className="shrink-0 text-warning"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-warning">
              Your standout score dropped
            </p>
            <p className="text-[12px] text-foreground-secondary">
              Last activity: {decayNotice.daysSinceActive} days ago
            </p>
          </div>
          <span className="text-[12px] font-medium text-warning">
            Capture work
          </span>
        </Link>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <ProjectComposer
            value={input}
            onValueChange={setInput}
            selectedModeId={selectedComposerMode?.id}
            onModeChange={setSelectedComposerMode}
            models={MODELS}
            selectedModelId={selectedModel.id}
            onModelChange={setSelectedModel}
            isSubmitting={submitting}
            onAction={handleComposerAction}
            approval={{
              label: `${score}% ready`,
              description:
                score >= 80
                  ? "This workspace is close to sendable. Check privacy and strongest proof before sharing."
                  : "Captured work stays private while Buffalo finds evidence gaps, privacy risk, and next repair.",
              state:
                score >= 80 ? "ready" : score < 40 ? "blocked" : "needs-review",
            }}
            onSubmit={(value, _mode, model) =>
              void handleSubmit(value, model ?? selectedModel)
            }
          />

          <PacketPathPanel
            project={project}
            steps={packetPathSteps}
            nextAction={packetNextAction}
            primaryHref={packetPrimaryHref}
          />

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <CurrentProofObjectCard
              project={project}
              receiptCount={
                project
                  ? projectEvidenceCount({
                      project,
                      workEntryCount: projectEntries.length,
                      vouchCount: projectVouches.length,
                    })
                  : 0
              }
              trustGapCount={projectMissingGaps + projectMediumGaps}
              pendingReceiptCount={linkedPendingSuggestions.length}
              nextAction={packetNextAction}
            />
            <NextMovePanel suggestions={suggestions} />
          </div>
        </div>

        <aside className="space-y-5">
          <CoachDraftsPanel />
          <ScoreCard />
          <ProfileViewsWidget handle={builder.handle} />
          <ProofQueue
            suggestions={pendingSuggestions}
            projects={projects}
            actingId={actingId}
            onSave={saveSuggestion}
            onApprove={(suggestionId) =>
              void patchSuggestion(
                suggestionId,
                { action: "approve" },
                "Project attached.",
                "Could not approve that project card.",
              )
            }
            onReject={(suggestionId) =>
              void patchSuggestion(
                suggestionId,
                { action: "reject" },
                "Suggestion dismissed.",
                "Could not reject that project card.",
              )
            }
          />
          <RecentProofPanel entries={workEntries} />
          <SignalSnapshot
            responses={responseEvents.length}
            vouches={vouches.length}
            projects={projects.length}
            updates={workEntries.length}
          />
        </aside>
      </div>
    </PageShell>
  );
}
