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
  ProofComposer,
  ProofQueue,
  RecentProofPanel,
  SignalSnapshot,
  type NextMoveSuggestion,
  type ProofEditDraft,
} from "./components/NowPanels";
import { ProfileViewsWidget } from "./components/ProfileViewsWidget";
import { ScoreCard } from "./components/ScoreCard";
import { useAppData } from "./hooks/useAppData";

import { CoachDraftsPanel } from "@/components/dashboard/CoachDraftsPanel";
import {
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
  type ComposerModel,
} from "@/components/ui-next";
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
      label: "Draft your first proof object",
      body: "Start with one project, repo, live URL, screenshot, or rough note. The page should grow from work, not profile fields.",
      href: "/app/projects/new",
      action: "Add project",
    });
  }

  if (args.workEntries.length === 0) {
    suggestions.push({
      id: "raw-work",
      label: "Add raw work",
      body: "Paste what changed today. Buffalo will turn it into a proof update with source context.",
      href: "/app",
      action: "Use input",
    });
  }

  if (!args.builder.githubUsername) {
    suggestions.push({
      id: "github",
      label: "Connect a work source",
      body: "GitHub, live URLs, commerce, writing, and social proof should feed the proof queue automatically.",
      href: "/app/sources",
      action: "Open sources",
    });
  }

  if (args.vouches.length === 0) {
    suggestions.push({
      id: "vouch",
      label: "Add one human witness",
      body: "A specific vouch turns a claim from self-reported into observed proof.",
      href: "/app/use",
      action: "Request vouch",
    });
  }

  if (args.projects.length > 0 && args.builder.privacy === "private") {
    suggestions.push({
      id: "visibility",
      label: "Make the proof usable",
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

const MODELS: ComposerModel[] = [
  {
    id: "capture",
    label: "Proof",
    icon: <Bot aria-hidden className="size-4" />,
    description: "Turn raw work into proof",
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
    description: "Package proof for a goal",
  },
];

export function NowScreen() {
  const searchToastShown = useRef(false);
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState<ComposerModel>(MODELS[0]!);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const {
    viewState,
    setViewState,
    builder,
    projects,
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
          toast.error("Could not draft that proof card.");
          return;
        }
        toast.success("Proof card drafted for review.");
        setInput("");
        await fetchData();
      } catch {
        toast.error("Could not draft that proof card.");
      } finally {
        setSubmitting(false);
      }
    },
    [fetchData],
  );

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
        "Proof card updated.",
        "Could not update that proof card.",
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
          description="The proof workspace could not refresh. Try once more before changing anything."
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
          title="Create your proof identity"
          description="The v1 flow starts with work, but Buffalo still needs a handle so the proof can become public."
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

  return (
    <PageShell contentClassName="max-w-[1240px] pb-32">
      <PageHeader
        eyebrow="Now"
        title="Become review-ready."
        description="Capture work, fix missing proof, send the strongest link, and learn from signals. This is the proof accelerator command surface."
        actions={
          <>
            <Button asChild variant="secondary" leftIcon={<Plug />}>
              <Link href="/app/sources">Sources</Link>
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
          <ProofComposer
            score={score}
            input={input}
            selectedModel={selectedModel}
            models={MODELS}
            submitting={submitting}
            onInputChange={setInput}
            onModelChange={setSelectedModel}
            onSubmit={(value, model) => void handleSubmit(value, model)}
          />

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <CurrentProofObjectCard project={project} />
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
                "Proof attached.",
                "Could not approve that proof card.",
              )
            }
            onReject={(suggestionId) =>
              void patchSuggestion(
                suggestionId,
                { action: "reject" },
                "Suggestion dismissed.",
                "Could not reject that proof card.",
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
