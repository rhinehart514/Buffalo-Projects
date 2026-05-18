"use client";

import {
  ArrowUpRight,
  Eye,
  MessageSquareText,
  MousePointerClick,
  Send,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { useAppData } from "../hooks/useAppData";

import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  SignalNextAction,
  Skeleton,
  Surface,
} from "@/components/ui-next";
import type {
  Campaign,
  Project,
  ProofSuggestion,
  ResponseEvent,
  Vouch,
} from "@/types/accelerator";

type SignalKind =
  | "viewed"
  | "ignored"
  | "clicked"
  | "vouched"
  | "asked"
  | "stale"
  | "improved";

interface SignalItem {
  id: string;
  kind: SignalKind;
  title: string;
  description: string;
  actionLabel: string;
  href: string;
  occurredAt: number;
}

function toTime(value: Date | string | undefined | null) {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function projectTitle(projects: Project[], projectId?: string) {
  return (
    projects.find((project) => project.id === projectId)?.title ??
    "Your proof page"
  );
}

function projectHref(projects: Project[], projectId?: string) {
  const project = projects.find((item) => item.id === projectId);
  return project ? `/app/projects/${project.id}` : "/app";
}

function responseEventCopy(event: ResponseEvent, projects: Project[]) {
  const title = projectTitle(projects, event.projectId);
  switch (event.type) {
    case "page_view":
      return {
        kind: "viewed" as const,
        title: `${title} was viewed`,
        description:
          "Someone opened the proof surface. Check whether the strongest artifact and next ask are clear enough to send again.",
        actionLabel: "Review proof",
      };
    case "demo_click":
    case "github_click":
    case "supporting_artifact_click":
      return {
        kind: "clicked" as const,
        title: `${title} earned an artifact click`,
        description:
          "A reviewer inspected proof instead of stopping at the summary. Keep the inspected artifact visible and repair any missing context around it.",
        actionLabel: "Inspect source",
      };
    case "contact_click":
    case "vouch_click":
    case "opportunity_click":
      return {
        kind: "asked" as const,
        title: `${title} created a follow-up path`,
        description:
          "The reviewer moved toward contact, vouching, or an opportunity. Tighten the send snippet and make the ask exact.",
        actionLabel: "Draft send",
      };
    case "launch_sent":
    case "campaign_created":
      return {
        kind: "improved" as const,
        title: `${title} entered a send cycle`,
        description:
          "A send path exists. Watch for opens, artifact clicks, replies, or vouches before changing the proof.",
        actionLabel: "Open send kit",
      };
    case "application_asset_copy":
    case "update_published":
    case "launch_created":
    case "share_click":
    default:
      return {
        kind: "improved" as const,
        title: `${title} changed`,
        description:
          "A useful signal was recorded. Connect it to a project claim so the next reviewer sees what changed.",
        actionLabel: "Review context",
      };
  }
}

function buildResponseSignals(
  responseEvents: ResponseEvent[],
  projects: Project[],
): SignalItem[] {
  return responseEvents.map((event) => {
    const copy = responseEventCopy(event, projects);
    return {
      id: `event-${event.id}`,
      href: projectHref(projects, event.projectId),
      occurredAt: toTime(event.occurredAt),
      ...copy,
    };
  });
}

function buildCampaignSignals(
  campaigns: Campaign[],
  projects: Project[],
): SignalItem[] {
  return campaigns.map((campaign) => {
    const totalResponse =
      campaign.clicks + campaign.replies + campaign.conversions;
    const kind: SignalKind =
      totalResponse > 0 ? "clicked" : campaign.opens > 0 ? "viewed" : "ignored";
    const title = projectTitle(projects, campaign.projectId);
    const actionLabel =
      totalResponse > 0 ? "Improve follow-up" : "Repair send path";

    return {
      id: `campaign-${campaign.id}`,
      kind,
      title: `${title} ${totalResponse > 0 ? "has send signal" : "needs send signal"}`,
      description: `${campaign.target} on ${campaign.channel}: ${campaign.opens} opens, ${campaign.clicks} clicks, ${campaign.replies} replies. Use this to decide whether to follow up, repair proof, or wait.`,
      actionLabel,
      href: projectHref(projects, campaign.projectId),
      occurredAt: toTime(campaign.updatedAt ?? campaign.createdAt),
    };
  });
}

function buildVouchSignals(
  vouches: Vouch[],
  projects: Project[],
): SignalItem[] {
  return vouches
    .filter((vouch) => Boolean(vouch.completedAt))
    .map((vouch) => ({
      id: `vouch-${vouch.id}`,
      kind: "vouched",
      title: `${vouch.authorName ?? "Someone"} vouched for ${projectTitle(
        projects,
        vouch.projectId,
      )}`,
      description:
        vouch.outcome ??
        vouch.contribution ??
        "A human witness added credibility. Make the vouch visible near the claim it supports.",
      actionLabel: "Review vouch",
      href: projectHref(projects, vouch.projectId),
      occurredAt: toTime(vouch.completedAt ?? vouch.createdAt),
    }));
}

function buildSuggestionSignals(
  proofSuggestions: ProofSuggestion[],
  projects: Project[],
): SignalItem[] {
  return proofSuggestions.map((suggestion) => ({
    id: `suggestion-${suggestion.id}`,
    kind: "asked",
    title: suggestion.title,
    description: `${suggestion.claim} ${suggestion.provenance ? `Source: ${suggestion.provenance}.` : ""}`,
    actionLabel: "Resolve suggestion",
    href: projectHref(projects, suggestion.projectId),
    occurredAt: toTime(suggestion.createdAt),
  }));
}

function buildSignals(args: {
  responseEvents: ResponseEvent[];
  campaigns: Campaign[];
  vouches: Vouch[];
  proofSuggestions: ProofSuggestion[];
  projects: Project[];
}) {
  return [
    ...buildResponseSignals(args.responseEvents, args.projects),
    ...buildCampaignSignals(args.campaigns, args.projects),
    ...buildVouchSignals(args.vouches, args.projects),
    ...buildSuggestionSignals(args.proofSuggestions, args.projects),
  ]
    .sort((a, b) => b.occurredAt - a.occurredAt)
    .slice(0, 12);
}

function signalSummary(signals: SignalItem[]) {
  return {
    needsAction: signals.filter((signal) =>
      ["ignored", "asked", "stale"].includes(signal.kind),
    ).length,
    inspected: signals.filter((signal) =>
      ["viewed", "clicked"].includes(signal.kind),
    ).length,
    trustAdded: signals.filter((signal) =>
      ["vouched", "improved"].includes(signal.kind),
    ).length,
  };
}

function SignalsLoading() {
  return (
    <PageShell ambient="none">
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-3xl" />
        <Skeleton className="h-40 rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    </PageShell>
  );
}

export function SignalsScreen() {
  const {
    viewState,
    projects,
    campaigns,
    responseEvents,
    vouches,
    proofSuggestions,
    refreshAgo,
  } = useAppData();

  if (viewState === "loading") {
    return <SignalsLoading />;
  }

  if (viewState !== "ready") {
    return (
      <PageShell ambient="none">
        <EmptyState
          title="Signals are available after your workspace loads."
          description="Sign in or finish your builder profile so Buffalo can connect views, clicks, sends, vouches, and proof suggestions to your projects."
          action={{ label: "Return home", href: "/app" }}
        />
      </PageShell>
    );
  }

  const signals = buildSignals({
    responseEvents,
    campaigns,
    vouches,
    proofSuggestions,
    projects,
  });
  const summary = signalSummary(signals);

  return (
    <PageShell ambient="none">
      <PageHeader
        eyebrow="Signals"
        title="What changed after you sent proof?"
        description="Views, clicks, vouches, send events, and proof suggestions become next actions. This page is for deciding what to repair, follow up on, or send next."
        actions={
          <>
            {refreshAgo && (
              <Badge variant="secondary" appearance="light">
                {refreshAgo}
              </Badge>
            )}
            <Button asChild variant="secondary" leftIcon={<Send />}>
              <Link href="/app">Open composer</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Surface variant="raised" radius="xl" padding="lg">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-glass-border pb-4">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Next actions
              </p>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
                Lead with the signal, not the chart. Every row says what
                happened and what to do next.
              </p>
            </div>
            <Badge
              variant={signals.length > 0 ? "info" : "secondary"}
              appearance="light"
            >
              {signals.length} tracked
            </Badge>
          </div>

          {signals.length > 0 ? (
            <div className="mt-3 divide-y divide-glass-border">
              {signals.map((signal) => (
                <Link
                  key={signal.id}
                  href={signal.href}
                  className="block py-3 first:pt-0 last:pb-0"
                >
                  <SignalNextAction
                    title={signal.title}
                    description={signal.description}
                    signal={signal.kind}
                    actionLabel={signal.actionLabel}
                    className="border-transparent bg-transparent px-0 py-0 shadow-none hover:bg-transparent"
                  />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              className="mt-4"
              icon={<Eye className="size-5" />}
              title="No send signals yet."
              description="Send a project link, publish an update, or request a vouch. Signals will appear here once reviewers interact with your proof."
              action={{ label: "Draft a send", href: "/app" }}
            />
          )}
        </Surface>

        <aside className="space-y-4">
          <Surface variant="panel" radius="xl" padding="lg">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck aria-hidden className="size-4 text-primary" />
              Readiness signal
            </div>
            <div className="mt-4 divide-y divide-glass-border border-y border-glass-border">
              <SignalMetric
                icon={<MessageSquareText aria-hidden />}
                label="Needs action"
                value={summary.needsAction}
              />
              <SignalMetric
                icon={<MousePointerClick aria-hidden />}
                label="Inspected"
                value={summary.inspected}
              />
              <SignalMetric
                icon={<ShieldCheck aria-hidden />}
                label="Trust added"
                value={summary.trustAdded}
              />
            </div>
            <p className="mt-4 text-xs leading-5 text-foreground-secondary">
              If a reviewer clicks evidence, preserve that artifact. If they ask
              a question or ignore the send, repair the claim before sending
              again.
            </p>
          </Surface>

          <Surface variant="solid" radius="xl" padding="lg">
            <p className="text-sm font-semibold text-foreground">
              Signal rules
            </p>
            <div className="mt-3 space-y-3 text-sm leading-6 text-foreground-secondary">
              <p>Views are context, not success.</p>
              <p>Artifact clicks mean the proof path is working.</p>
              <p>Questions are trust gaps in disguise.</p>
              <p>Vouches should sit near the claim they support.</p>
            </div>
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="mt-4 w-full"
              rightIcon={<ArrowUpRight />}
            >
              <Link href="/app/projects">Review projects</Link>
            </Button>
          </Surface>
        </aside>
      </div>
    </PageShell>
  );
}

function SignalMetric({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex items-center gap-2 text-sm text-foreground-secondary">
        <span className="text-foreground-tertiary [&_svg]:size-4">{icon}</span>
        {label}
      </div>
      <span className="text-lg font-semibold tabular-nums text-foreground">
        {value}
      </span>
    </div>
  );
}
