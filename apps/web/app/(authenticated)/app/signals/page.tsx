"use client";

import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FileText,
  GitBranch,
  Mail,
  MousePointerClick,
  Send,
  Share2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import {
  deriveReadiness,
  entriesForProject,
  milestonesForProject,
  vouchesForProject,
  type ReadinessItem,
} from "../components/proof-model";
import { useAppData } from "../hooks/useAppData";

import {
  Button,
  EmptyState,
  MetricTile,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import type {
  Milestone,
  Project,
  ResponseEvent,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";

interface ClickStats {
  demoClicks: number;
  githubClicks: number;
  supportingClicks?: number;
  contactClicks?: number;
  shareClicks?: number;
  total?: number;
}

interface ViewStats {
  totalViews: number;
  viewsByDay: Record<string, number>;
  topReferrers: Record<string, number>;
}

interface ProfileViewTrend {
  thisWeekViews: number;
  lastWeekViews: number;
  trend: "up" | "down" | "neutral";
  trendPercent: number;
}

interface ImprovementItem {
  title: string;
  body: string;
  href: string;
  action: string;
}

interface SignalRepairItem extends ImprovementItem {
  id: string;
  projectTitle: string;
  signal: string;
  gap: string;
  timestamp: Date | string | null;
}

interface SignalReplayItem {
  id: string;
  title: string;
  body: string;
  href: string;
  action: string;
  timestamp: Date | string | null;
  icon: ReactNode;
}

function isSignalRepairItem(
  item: ImprovementItem | SignalRepairItem,
): item is SignalRepairItem {
  return "id" in item;
}

type ShareFeedbackTone = "neutral" | "attention" | "positive";

const EMPTY_CLICK_STATS: Required<ClickStats> = {
  demoClicks: 0,
  githubClicks: 0,
  supportingClicks: 0,
  contactClicks: 0,
  shareClicks: 0,
  total: 0,
};

const EMPTY_VIEW_STATS: ViewStats = {
  totalViews: 0,
  viewsByDay: {},
  topReferrers: {},
};

const PROOF_CLICK_EVENT_TYPES = new Set<ResponseEvent["type"]>([
  "demo_click",
  "github_click",
  "supporting_artifact_click",
  "contact_click",
  "share_click",
  "vouch_click",
  "opportunity_click",
  "application_asset_copy",
]);

function dateToTime(value: Date | string | undefined | null) {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function formatCount(value: number) {
  return new Intl.NumberFormat("en", { notation: "compact" }).format(value);
}

function relativeSignalTime(value: Date | string | undefined | null) {
  const time = dateToTime(value);
  if (!time) {
    return "recently";
  }

  const diff = Date.now() - time;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  if (hours < 24) {
    return `${hours}h ago`;
  }
  if (days < 7) {
    return `${days}d ago`;
  }

  return new Date(time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getLastSevenDays(viewsByDay: Record<string, number>) {
  const today = new Date();

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    const key = date.toISOString().split("T")[0]!;

    return {
      key,
      label: date.toLocaleDateString("en", { weekday: "short" }),
      value: viewsByDay[key] ?? 0,
    };
  });
}

function publicProjectPath(handle: string, project: Project) {
  const path = `/b/${handle}/${project.slug || project.id}`;
  if (project.privacy === "link" && project.shareToken) {
    return `${path}?token=${encodeURIComponent(project.shareToken)}`;
  }
  return path;
}

function projectTitle(projects: Project[], projectId?: string) {
  return projects.find((project) => project.id === projectId)?.title;
}

function responseEventReplayItem(
  event: ResponseEvent,
  projects: Project[],
): SignalReplayItem {
  const title = projectTitle(projects, event.projectId);
  const projectLabel = title ?? "project page";
  const projectHref = event.projectId
    ? `/app/projects/${event.projectId}/readiness`
    : "/app/use";

  switch (event.type) {
    case "page_view":
      return {
        id: `event-${event.id}`,
        title: `${title ? `${title} opened` : "Project page opened"}`,
        body: "A reviewer reached the project page. If clicks stay quiet, make the next action more explicit before sending again.",
        href: projectHref,
        action: title ? "Improve project" : "Use project",
        timestamp: event.occurredAt,
        icon: <BarChart3 />,
      };
    case "demo_click":
      return {
        id: `event-${event.id}`,
        title: "Demo inspected",
        body: `Someone clicked the live artifact for ${projectLabel}. Follow up while the working project is fresh.`,
        href: projectHref,
        action: "Sharpen ask",
        timestamp: event.occurredAt,
        icon: <ExternalLink />,
      };
    case "github_click":
      return {
        id: `event-${event.id}`,
        title: "Repo inspected",
        body: `Technical evidence got attention for ${projectLabel}. Make the implementation claim easy to defend.`,
        href: projectHref,
        action: "Review project",
        timestamp: event.occurredAt,
        icon: <GitBranch />,
      };
    case "supporting_artifact_click":
      return {
        id: `event-${event.id}`,
        title: "Supporting artifact inspected",
        body: `A reviewer opened a supporting source for ${projectLabel}. Make sure the project page explains why that artifact matters.`,
        href: projectHref,
        action: "Connect evidence",
        timestamp: event.occurredAt,
        icon: <FileText />,
      };
    case "contact_click":
      return {
        id: `event-${event.id}`,
        title: "Contact intent",
        body: "Someone moved from project to contact. Send a concise follow-up tied to the project they inspected.",
        href: "/app/use",
        action: "Draft follow-up",
        timestamp: event.occurredAt,
        icon: <Mail />,
      };
    case "share_click":
      return {
        id: `event-${event.id}`,
        title: "Project forwarded",
        body: "The link is moving beyond the first viewer. Keep this project current before the next open.",
        href: "/app",
        action: "Add update",
        timestamp: event.occurredAt,
        icon: <Share2 />,
      };
    case "vouch_click":
      return {
        id: `event-${event.id}`,
        title: "Witness link opened",
        body: "The vouch request got attention. If it does not complete, ask a more specific observer.",
        href: "/app/use",
        action: "Request witness",
        timestamp: event.occurredAt,
        icon: <CheckCircle2 />,
      };
    case "application_asset_copy":
      return {
        id: `event-${event.id}`,
        title: "Application copy used",
        body: "The project has moved into an external application. Make sure the linked page supports the exact claim.",
        href: projectHref,
        action: "Check gaps",
        timestamp: event.occurredAt,
        icon: <Send />,
      };
    default:
      return {
        id: `event-${event.id}`,
        title: "Project signal received",
        body: "A project interaction came back. Use it to decide what to update before the next send.",
        href: projectHref,
        action: "Inspect signal",
        timestamp: event.occurredAt,
        icon: <MousePointerClick />,
      };
  }
}

function vouchReplayItem(vouch: Vouch, projects: Project[]): SignalReplayItem {
  const title = projectTitle(projects, vouch.projectId);
  const witness = vouch.authorName ?? "A witness";

  return {
    id: `vouch-${vouch.id}`,
    title: `${witness} vouched${title ? ` for ${title}` : ""}`,
    body:
      vouch.contribution ??
      vouch.text ??
      "A witness added outside validation. Send the project again while the trust signal is fresh.",
    href: vouch.projectId
      ? `/app/projects/${vouch.projectId}/project`
      : "/app/use",
    action: vouch.projectId ? "Review vouch" : "Use vouch",
    timestamp: vouch.completedAt ?? vouch.createdAt,
    icon: <CheckCircle2 />,
  };
}

function getSignalReplayItems({
  responseEvents,
  vouches,
  projects,
}: {
  responseEvents: ResponseEvent[];
  vouches: Vouch[];
  projects: Project[];
}) {
  return [
    ...responseEvents.map((event) => responseEventReplayItem(event, projects)),
    ...vouches.map((vouch) => vouchReplayItem(vouch, projects)),
  ]
    .sort((a, b) => dateToTime(b.timestamp) - dateToTime(a.timestamp))
    .slice(0, 5);
}

function projectSectionHref(projectId: string, item: ReadinessItem) {
  const projectPath = `/app/projects/${projectId}`;

  switch (item.label) {
    case "Clarity":
    case "Evidence":
      return projectPath;
    case "Specificity":
    case "Skill evidence":
    case "Outcome evidence":
      return `${projectPath}/project`;
    case "Recency":
      return "/app";
    case "External validation":
    case "Send readiness":
      return `${projectPath}/share`;
    default:
      return `${projectPath}/readiness`;
  }
}

function projectRepairAction(item: ReadinessItem) {
  switch (item.label) {
    case "Clarity":
      return "Edit summary";
    case "Evidence":
      return "Attach evidence";
    case "Specificity":
      return "Write claim";
    case "Recency":
      return "Log update";
    case "Skill evidence":
      return "Back skill";
    case "Outcome evidence":
      return "Add outcome";
    case "External validation":
      return "Request witness";
    case "Send readiness":
      return "Create send link";
    default:
      return "Repair project";
  }
}

function countProjectEvents(
  events: ResponseEvent[],
  type: ResponseEvent["type"],
) {
  return events.filter((event) => event.type === type).length;
}

function signalTimestamp({
  events,
  vouches,
}: {
  events: ResponseEvent[];
  vouches: Vouch[];
}) {
  const latestEvent = events.reduce<Date | string | null>(
    (latest, event) =>
      dateToTime(event.occurredAt) > dateToTime(latest)
        ? event.occurredAt
        : latest,
    null,
  );

  return vouches.reduce<Date | string | null>((latest, vouch) => {
    const timestamp = vouch.completedAt ?? vouch.createdAt;
    return dateToTime(timestamp) > dateToTime(latest) ? timestamp : latest;
  }, latestEvent);
}

function projectSignalLabel({
  events,
  vouches,
}: {
  events: ResponseEvent[];
  vouches: Vouch[];
}) {
  const completedVouches = vouches.filter((vouch) => vouch.completedAt).length;
  const demoClicks = countProjectEvents(events, "demo_click");
  const githubClicks = countProjectEvents(events, "github_click");
  const supportingClicks = countProjectEvents(
    events,
    "supporting_artifact_click",
  );
  const contactClicks = countProjectEvents(events, "contact_click");
  const pageViews = countProjectEvents(events, "page_view");

  if (completedVouches > 0) {
    return `${completedVouches} witness${completedVouches === 1 ? "" : "es"} received`;
  }
  if (contactClicks > 0) {
    return `${contactClicks} contact click${contactClicks === 1 ? "" : "s"}`;
  }
  if (demoClicks > 0) {
    return `${demoClicks} demo click${demoClicks === 1 ? "" : "s"}`;
  }
  if (githubClicks > 0) {
    return `${githubClicks} repo click${githubClicks === 1 ? "" : "s"}`;
  }
  if (supportingClicks > 0) {
    return `${supportingClicks} evidence click${supportingClicks === 1 ? "" : "s"}`;
  }
  if (pageViews > 0) {
    return `${pageViews} open${pageViews === 1 ? "" : "s"}`;
  }
  return "No tracked signal yet";
}

function readinessItemByLabel(items: ReadinessItem[], label: string) {
  return items.find((item) => item.label === label);
}

function firstRepairableItem(items: ReadinessItem[]) {
  const priority = [
    "Evidence",
    "Clarity",
    "Specificity",
    "Outcome evidence",
    "Skill evidence",
    "External validation",
    "Recency",
    "Send readiness",
  ];

  return priority
    .map((label) => readinessItemByLabel(items, label))
    .find((item): item is ReadinessItem =>
      Boolean(item && item.level !== "Strong"),
    );
}

function signalSpecificRepairItem({
  readiness,
  events,
  vouches,
}: {
  readiness: ReadinessItem[];
  events: ResponseEvent[];
  vouches: Vouch[];
}) {
  const completedVouches = vouches.some((vouch) => vouch.completedAt);
  const hasDemoClick = events.some((event) => event.type === "demo_click");
  const hasGithubClick = events.some((event) => event.type === "github_click");
  const hasSupportingClick = events.some(
    (event) => event.type === "supporting_artifact_click",
  );
  const hasPageView = events.some((event) => event.type === "page_view");
  const hasClick = events.some((event) =>
    PROOF_CLICK_EVENT_TYPES.has(event.type),
  );

  if (completedVouches) {
    return (
      readinessItemByLabel(readiness, "Outcome evidence") ??
      readinessItemByLabel(readiness, "Specificity") ??
      readinessItemByLabel(readiness, "External validation")
    );
  }
  if (hasDemoClick) {
    return (
      readinessItemByLabel(readiness, "Outcome evidence") ??
      readinessItemByLabel(readiness, "Specificity")
    );
  }
  if (hasGithubClick) {
    return (
      readinessItemByLabel(readiness, "Skill evidence") ??
      readinessItemByLabel(readiness, "Specificity")
    );
  }
  if (hasSupportingClick) {
    return (
      readinessItemByLabel(readiness, "Evidence") ??
      readinessItemByLabel(readiness, "Outcome evidence") ??
      readinessItemByLabel(readiness, "Specificity")
    );
  }
  if (hasPageView && !hasClick) {
    return (
      readinessItemByLabel(readiness, "Evidence") ??
      readinessItemByLabel(readiness, "Clarity") ??
      readinessItemByLabel(readiness, "Send readiness")
    );
  }

  return null;
}

function getSignalRepairItems({
  projects,
  responseEvents,
  workEntries,
  milestones,
  vouches,
}: {
  projects: Project[];
  responseEvents: ResponseEvent[];
  workEntries: WorkEntry[];
  milestones: Milestone[];
  vouches: Vouch[];
}): SignalRepairItem[] {
  return projects
    .flatMap((project) => {
      const projectEvents = responseEvents.filter(
        (event) => event.projectId === project.id,
      );
      const exactVouches = vouches.filter(
        (vouch) => vouch.projectId === project.id,
      );
      const projectEntries = entriesForProject(workEntries, project.id);
      const projectMilestones = milestonesForProject(milestones, project.id);
      const projectVouches = vouchesForProject(vouches, project.id);
      const readiness = deriveReadiness({
        project,
        entries: projectEntries,
        milestones: projectMilestones,
        vouches: projectVouches,
      });
      const signalItem = signalSpecificRepairItem({
        readiness,
        events: projectEvents,
        vouches: exactVouches,
      });
      const repairItem =
        signalItem && signalItem.level !== "Strong"
          ? signalItem
          : firstRepairableItem(readiness);

      if (!repairItem) {
        return [];
      }

      const hasSignal = projectEvents.length > 0 || exactVouches.length > 0;
      const signal = projectSignalLabel({
        events: projectEvents,
        vouches: exactVouches,
      });

      return [
        {
          id: `${project.id}-${repairItem.label}`,
          projectTitle: project.title,
          title: hasSignal
            ? `Repair ${repairItem.label.toLowerCase()}`
            : `Prep ${project.title} for the next send`,
          signal,
          gap: repairItem.label,
          body: hasSignal
            ? `${signal} came back. ${repairItem.nextAction}`
            : `${repairItem.detail} ${repairItem.nextAction}`,
          href: projectSectionHref(project.id, repairItem),
          action: projectRepairAction(repairItem),
          timestamp: signalTimestamp({
            events: projectEvents,
            vouches: exactVouches,
          }),
        },
      ];
    })
    .sort((a, b) => {
      const signalOrder =
        Number(b.signal !== "No tracked signal yet") -
        Number(a.signal !== "No tracked signal yet");
      if (signalOrder !== 0) {
        return signalOrder;
      }
      return dateToTime(b.timestamp) - dateToTime(a.timestamp);
    })
    .slice(0, 4);
}

function getShareFeedback({
  totalViews,
  totalClicks,
  contactClicks,
  shareClicks,
}: {
  totalViews: number;
  totalClicks: number;
  contactClicks: number;
  shareClicks: number;
}): { title: string; body: string; tone: ShareFeedbackTone } {
  if (totalViews === 0) {
    return {
      title: "No opens after sharing yet",
      body: "Send the project page to one specific reviewer, then use this panel to see whether they opened, clicked, or reached out.",
      tone: "neutral",
    };
  }

  if (totalClicks === 0) {
    return {
      title: "People are opening, but not acting",
      body: "Lead with the strongest project link and make the next action obvious: demo, repo, or contact.",
      tone: "attention",
    };
  }

  if (contactClicks === 0) {
    return {
      title: "Artifact interest is showing",
      body: "Reviewers are clicking into the work. Add a clearer ask wherever you share the link so interest turns into a reply.",
      tone: "positive",
    };
  }

  return {
    title: "Contact intent is showing",
    body:
      shareClicks > 0
        ? "The project page is getting sent and contact clicks are coming through. Keep using the same link while the signal is fresh."
        : "Someone moved from project to contact. Follow up with the project or referrer that created the spike.",
    tone: "positive",
  };
}

function getImprovementItems({
  publicProjects,
  demoReadyCount,
  githubReadyCount,
  totalViews,
  totalClicks,
  demoClicks,
  githubClicks,
  contactClicks,
  topReferrerCount,
  workEntryCount,
  vouchCount,
}: {
  publicProjects: Project[];
  demoReadyCount: number;
  githubReadyCount: number;
  totalViews: number;
  totalClicks: number;
  demoClicks: number;
  githubClicks: number;
  contactClicks: number;
  topReferrerCount: number;
  workEntryCount: number;
  vouchCount: number;
}): ImprovementItem[] {
  const items: ImprovementItem[] = [];

  if (publicProjects.length === 0) {
    items.push({
      title: "Publish one inspectable project",
      body: "Signals get useful once a reviewer can open a real project, not only an empty project page.",
      href: "/app/projects/new",
      action: "Add project",
    });
  }

  if (totalViews === 0) {
    items.push({
      title: "Create the first signal",
      body: "Send the project page to a real reviewer and check back for opens, referrers, and clicks.",
      href: "/app/use",
      action: "Use project",
    });
  }

  if (totalViews > 0 && totalClicks === 0) {
    items.push({
      title: "Move the strongest action higher",
      body: "People have opened the page but have not clicked. Lead with the project most likely to earn a demo or repo click.",
      href: "/app/projects",
      action: "Review projects",
    });
  }

  if (demoReadyCount === 0) {
    items.push({
      title: "Add a live demo link",
      body: "Demo clicks are the fastest signal that someone inspected the working thing.",
      href: "/app/projects",
      action: "Add demo",
    });
  } else if (totalViews > 0 && demoClicks === 0) {
    items.push({
      title: "Make the demo easier to choose",
      body: "You have demo-ready work, but no demo clicks yet. Use project to send the strongest project link directly.",
      href: "/app/use",
      action: "Use project",
    });
  }

  if (githubReadyCount === 0) {
    items.push({
      title: "Attach repo evidence",
      body: "A GitHub link gives technical reviewers a direct way to inspect the implementation.",
      href: "/app/projects",
      action: "Add repo",
    });
  } else if (totalViews > 0 && githubClicks === 0) {
    items.push({
      title: "Put repo evidence in the path",
      body: "Repo evidence exists, but no one has clicked it. Mention the repo when you send the project.",
      href: "/app/use",
      action: "Copy snippet",
    });
  }

  if (topReferrerCount === 0 && totalViews > 0) {
    items.push({
      title: "Send through one trackable channel",
      body: "No referrer is standing out yet. Send the page from a specific channel so you can compare what works.",
      href: "/app/use",
      action: "Use again",
    });
  }

  if (contactClicks === 0 && totalClicks > 0) {
    items.push({
      title: "Turn inspection into a reply",
      body: "Reviewers are clicking project links. Pair your next share with a direct ask for feedback, an intro, or an interview.",
      href: "/app/use",
      action: "Draft ask",
    });
  }

  if (workEntryCount < 3) {
    items.push({
      title: "Add recent work evidence",
      body: "Fresh work entries make the page feel active when a reviewer returns after the first open.",
      href: "/app",
      action: "Add evidence",
    });
  }

  if (vouchCount === 0) {
    items.push({
      title: "Get one outside vouch",
      body: "A vouch helps explain why a viewer should trust the work after they click through.",
      href: "/app/use",
      action: "Request vouch",
    });
  }

  return items.slice(0, 4);
}

export default function AppSignalsPage() {
  const {
    viewState,
    builder,
    projects,
    campaigns,
    responseEvents,
    milestones,
    workEntries,
    vouches,
  } = useAppData();
  const [clickStats, setClickStats] = useState<ClickStats | null>(null);
  const [viewStats, setViewStats] = useState<ViewStats | null>(null);
  const [viewTrend, setViewTrend] = useState<ProfileViewTrend | null>(null);
  const [analyticsState, setAnalyticsState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const publicProjects = useMemo(
    () =>
      projects
        .filter(
          (project) =>
            project.privacy === "public" || project.privacy === "link",
        )
        .sort(
          (a, b) => dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt),
        ),
    [projects],
  );

  useEffect(() => {
    if (!builder?.handle) {
      return;
    }

    const fetchAnalytics = async () => {
      setAnalyticsState("loading");
      try {
        const token = await getIdToken();
        if (!token) {
          setAnalyticsState("error");
          return;
        }

        const headers = { Authorization: `Bearer ${token}` };
        const [clicksRes, viewsRes, trendRes] = await Promise.all([
          fetch(
            `/api/analytics/clicks?handle=${encodeURIComponent(builder.handle)}`,
            { headers },
          ),
          fetch(
            `/api/analytics/views?handle=${encodeURIComponent(builder.handle)}`,
            { headers },
          ),
          fetch("/api/me/profile-views", { headers }),
        ]);

        if (clicksRes.ok) {
          const data = (await clicksRes.json()) as ClickStats;
          setClickStats(data);
        }
        if (viewsRes.ok) {
          const data = (await viewsRes.json()) as ViewStats;
          setViewStats(data);
        }
        if (trendRes.ok) {
          const data = (await trendRes.json()) as ProfileViewTrend;
          setViewTrend(data);
        }
        setAnalyticsState(
          clicksRes.ok || viewsRes.ok || trendRes.ok ? "ready" : "error",
        );
      } catch {
        setAnalyticsState("error");
      }
    };

    void fetchAnalytics();
  }, [builder?.handle]);

  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1100px]">
        <Skeleton variant="card" className="h-[360px] max-w-[1100px]" />
      </PageShell>
    );
  }

  if (viewState === "error" || viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Project signals unavailable"
          description="We could not load your project page. Refresh your session, then come back to inspect views and project clicks."
          action={{ label: "Back to app", href: "/app" }}
        />
      </PageShell>
    );
  }

  const normalizedClickStats = {
    ...EMPTY_CLICK_STATS,
    ...clickStats,
  };
  normalizedClickStats.total =
    clickStats?.total ??
    normalizedClickStats.demoClicks +
      normalizedClickStats.githubClicks +
      normalizedClickStats.supportingClicks +
      normalizedClickStats.contactClicks +
      normalizedClickStats.shareClicks;

  const normalizedViewStats = viewStats ?? EMPTY_VIEW_STATS;
  const strongestProject = publicProjects[0] ?? null;
  const demoReadyCount = publicProjects.filter((project) =>
    Boolean(project.projectUrl),
  ).length;
  const githubReadyCount = publicProjects.filter((project) =>
    Boolean(project.githubRepoUrl),
  ).length;
  const demoClicks = normalizedClickStats.demoClicks;
  const githubClicks = normalizedClickStats.githubClicks;
  const supportingClicks = normalizedClickStats.supportingClicks;
  const contactClicks = normalizedClickStats.contactClicks;
  const shareClicks = normalizedClickStats.shareClicks;
  const totalClicks = normalizedClickStats.total;
  const totalViews = normalizedViewStats.totalViews;
  const thisWeekViews = viewTrend?.thisWeekViews ?? 0;
  const lastWeekViews = viewTrend?.lastWeekViews ?? 0;
  const topReferrers = Object.entries(normalizedViewStats.topReferrers).sort(
    ([, a], [, b]) => b - a,
  );
  const viewDays = getLastSevenDays(normalizedViewStats.viewsByDay);
  const maxDailyViews = Math.max(...viewDays.map((day) => day.value), 1);
  const clickThroughRate =
    totalViews > 0 ? Math.round((totalClicks / totalViews) * 100) : 0;
  const topReferrerCount = topReferrers[0]?.[1] ?? 0;
  const trendLabel =
    viewTrend && viewTrend.trend !== "neutral"
      ? `${viewTrend.trend === "up" ? "+" : "-"}${viewTrend.trendPercent}% vs last week`
      : "No weekly change yet";
  const shareFeedback = getShareFeedback({
    totalViews,
    totalClicks,
    contactClicks,
    shareClicks,
  });
  const improvementItems = getImprovementItems({
    publicProjects,
    demoReadyCount,
    githubReadyCount,
    totalViews,
    totalClicks,
    demoClicks,
    githubClicks,
    contactClicks,
    topReferrerCount,
    workEntryCount: workEntries.length,
    vouchCount: vouches.length,
  });
  const signalRepairItems = getSignalRepairItems({
    projects,
    responseEvents,
    workEntries,
    milestones,
    vouches,
  });
  const signalReplayItems = getSignalReplayItems({
    responseEvents,
    vouches,
    projects,
  });
  const metrics: Array<{
    label: string;
    value: string | number;
    detail: string;
  }> = [
    {
      label: "Views",
      value: formatCount(totalViews),
      detail: `${formatCount(thisWeekViews)} this week`,
    },
    {
      label: "Clicks",
      value: formatCount(totalClicks),
      detail: `${clickThroughRate}% view to click`,
    },
    {
      label: "Referrers",
      value: topReferrers.length,
      detail:
        topReferrers.length > 0
          ? `${topReferrers[0]![0]} leads`
          : "No source yet",
    },
    {
      label: "Shareable projects",
      value: publicProjects.length,
      detail: `${demoReadyCount} demo, ${githubReadyCount} repo`,
    },
    {
      label: "Tracked sends",
      value: campaigns.length,
      detail: `${responseEvents.length} response events`,
    },
  ];
  const clickBreakdown: Array<{
    label: string;
    value: number;
    icon: ReactNode;
    description: string;
  }> = [
    {
      label: "Demo",
      value: demoClicks,
      icon: <ExternalLink />,
      description: "Live-product intent",
    },
    {
      label: "GitHub",
      value: githubClicks,
      icon: <GitBranch />,
      description: "Technical inspection",
    },
    {
      label: "Evidence",
      value: supportingClicks,
      icon: <FileText />,
      description: "Supporting artifact",
    },
    {
      label: "Contact",
      value: contactClicks,
      icon: <Mail />,
      description: "Reply or outreach intent",
    },
    {
      label: "Share",
      value: shareClicks,
      icon: <Share2 />,
      description: "Forwarded project signal",
    },
  ];

  return (
    <PageShell contentClassName="max-w-[1100px]">
      <PageHeader
        eyebrow="Signals"
        title="Views, clicks, vouches, and feedback."
        description="Project-page views, project clicks, referrers, and recommendations that show what to improve before the next send."
        actions={
          <>
            <Button asChild variant="secondary" leftIcon={<Send />}>
              <Link href="/app/use">Use project</Link>
            </Button>
            <Button asChild variant="secondary" leftIcon={<ExternalLink />}>
              <Link href={`/b/${builder.handle}`}>Project page</Link>
            </Button>
          </>
        }
      />

      {analyticsState === "error" && (
        <Surface
          variant="panel"
          radius="md"
          padding="md"
          className="mb-5 border-warning/20 bg-warning/10"
        >
          <p className="text-sm text-warning">
            Signals could not refresh. Showing safe defaults and any
            project-page data already loaded.
          </p>
        </Surface>
      )}

      <div className="grid gap-3 md:grid-cols-5">
        {metrics.map(({ label, value, detail }) => (
          <MetricTile
            key={label}
            value={value}
            label={`${label} - ${detail}`}
          />
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Surface variant="raised" radius="xl" padding="xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-foreground-secondary">
                  <BarChart3 size={16} strokeWidth={1.6} />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                    Views
                  </span>
                </div>
                <h2 className="mt-3 text-[22px] font-semibold tracking-normal text-foreground">
                  Last 7 days
                </h2>
              </div>
              <TrendBadge trend={viewTrend?.trend ?? "neutral"}>
                {trendLabel}
              </TrendBadge>
            </div>

            <div className="mt-8 flex h-44 items-end gap-2 sm:gap-3">
              {viewDays.map((day) => (
                <div
                  key={day.key}
                  className="flex min-w-0 flex-1 flex-col items-center gap-2"
                >
                  <div className="flex h-32 w-full items-end rounded-control bg-white/[0.035] px-1">
                    <div
                      className="w-full rounded-lg bg-white/75"
                      style={{
                        height:
                          day.value === 0
                            ? "6px"
                            : `${Math.max(10, (day.value / maxDailyViews) * 100)}%`,
                      }}
                      aria-label={`${day.value} views on ${day.key}`}
                    />
                  </div>
                  <span className="text-[11px] text-foreground-secondary">
                    {day.label}
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    {day.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-3 border-t border-glass-border pt-5 sm:grid-cols-3">
              <SignalStat
                label="This week"
                value={thisWeekViews}
                detail="recent opens"
              />
              <SignalStat
                label="Last week"
                value={lastWeekViews}
                detail="comparison"
              />
              <SignalStat
                label="Best referrer"
                value={topReferrers[0]?.[0] ?? "None yet"}
                detail={
                  topReferrerCount > 0
                    ? `${topReferrerCount} view${topReferrerCount === 1 ? "" : "s"}`
                    : "needs source"
                }
              />
            </div>
          </Surface>

          <Surface variant="panel" radius="xl" padding="xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-semibold text-foreground">
                  Click intent
                </h2>
                <p className="mt-1 text-sm text-foreground-secondary">
                  Which action reviewers chose after opening the page.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary">
                <MousePointerClick size={14} strokeWidth={1.6} />
                {clickThroughRate}% click rate
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {clickBreakdown.map((item) => (
                <ClickIntentTile
                  key={item.label}
                  label={item.label}
                  value={item.value}
                  icon={item.icon}
                  description={item.description}
                  max={Math.max(totalClicks, 1)}
                />
              ))}
            </div>
          </Surface>

          <SignalReplayPanel items={signalReplayItems} />

          <Surface variant="panel" radius="xl" padding="xl">
            <h2 className="text-[18px] font-semibold text-foreground">
              Referrers
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Where opens came from in the current response window.
            </p>
            <div className="mt-5 space-y-3">
              {topReferrers.length > 0 ? (
                topReferrers.map(([domain, count], index) => (
                  <ReferrerRow
                    key={domain}
                    domain={domain}
                    count={count}
                    rank={index + 1}
                    max={topReferrerCount}
                  />
                ))
              ) : (
                <EmptyPanel
                  title="No referrers yet"
                  body="Direct opens and blocked referrers can still count as views. Send through one clear channel to make source signals easier to read."
                />
              )}
            </div>
          </Surface>
        </div>

        <aside className="space-y-5">
          <Surface
            variant={shareFeedback.tone === "attention" ? "accent" : "panel"}
            radius="xl"
            padding="lg"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-glass-border bg-glass-fill text-foreground-secondary">
                {shareFeedback.tone === "positive" ? (
                  <CheckCircle2 size={16} strokeWidth={1.7} />
                ) : (
                  <Share2 size={16} strokeWidth={1.7} />
                )}
              </span>
              <div>
                <h2 className="text-[16px] font-semibold text-foreground">
                  {shareFeedback.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                  {shareFeedback.body}
                </p>
              </div>
            </div>
          </Surface>

          <SignalRepairQueuePanel
            repairItems={signalRepairItems}
            fallbackItems={improvementItems}
          />

          <Surface variant="panel" radius="xl" padding="lg">
            <h2 className="text-[16px] font-semibold text-foreground">
              Strongest use target
            </h2>
            {strongestProject ? (
              <>
                <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                  {strongestProject.title}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="secondary">
                    <Link
                      href={publicProjectPath(builder.handle, strongestProject)}
                    >
                      Open project
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link href="/app/use">Use it</Link>
                  </Button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                Add a public or link-share project before sending project-level
                evidence.
              </p>
            )}
          </Surface>
        </aside>
      </div>
    </PageShell>
  );
}

function TrendBadge({
  trend,
  children,
}: {
  trend: ProfileViewTrend["trend"];
  children: ReactNode;
}) {
  const Icon = trend === "down" ? TrendingDown : TrendingUp;

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs font-semibold text-foreground-secondary">
      <Icon size={14} strokeWidth={1.7} />
      {children}
    </span>
  );
}

function SignalStat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
        {label}
      </p>
      <p className="mt-2 truncate text-[18px] font-semibold text-foreground">
        {value}
      </p>
      <p className="mt-1 text-xs text-foreground-secondary">{detail}</p>
    </div>
  );
}

function ClickIntentTile({
  label,
  value,
  icon,
  description,
  max,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  description: string;
  max: number;
}) {
  return (
    <div className="rounded-panel border border-glass-border bg-glass-fill p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-foreground-secondary [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </span>
        <span className="text-[22px] font-semibold leading-none text-foreground">
          {value}
        </span>
      </div>
      <p className="mt-3 text-sm font-semibold text-foreground">{label}</p>
      <p className="mt-1 text-xs text-foreground-secondary">{description}</p>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full bg-white/70"
          style={{ width: `${Math.max(4, (value / max) * 100)}%` }}
        />
      </div>
    </div>
  );
}

function SignalReplayPanel({ items }: { items: SignalReplayItem[] }) {
  return (
    <Surface variant="panel" radius="xl" padding="xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-foreground">
            Signal replay
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Recent opens, clicks, sends, and vouches translated into the next
            project move.
          </p>
        </div>
        <Button asChild size="sm" variant="secondary">
          <Link href="/app/use">Send again</Link>
        </Button>
      </div>

      <div className="mt-5 space-y-3">
        {items.length > 0 ? (
          items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className="group block rounded-panel border border-glass-border bg-glass-fill px-4 py-3 transition-colors hover:border-glass-border-hover hover:bg-glass-fill-elevated"
            >
              <div className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-glass-border bg-background text-foreground-secondary [&_svg]:h-4 [&_svg]:w-4">
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {item.title}
                    </span>
                    <span className="text-xs text-foreground-tertiary">
                      {relativeSignalTime(item.timestamp)}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-foreground-secondary">
                    {item.body}
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                    {item.action}
                    <ArrowUpRight
                      size={13}
                      strokeWidth={1.7}
                      className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </span>
                </span>
              </div>
            </Link>
          ))
        ) : (
          <EmptyPanel
            title="No signal replay yet"
            body="Send one project page, request a witness, or copy a goal snippet. Opens, clicks, and completed vouches will appear here with a suggested repair."
          />
        )}
      </div>
    </Surface>
  );
}

function SignalRepairQueuePanel({
  repairItems,
  fallbackItems,
}: {
  repairItems: SignalRepairItem[];
  fallbackItems: ImprovementItem[];
}) {
  const hasProjectRepairs = repairItems.length > 0;
  const items = hasProjectRepairs ? repairItems : fallbackItems;

  return (
    <Surface variant="raised" radius="xl" padding="lg">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-glass-border bg-glass-fill text-foreground-secondary">
          <MousePointerClick size={16} strokeWidth={1.7} />
        </span>
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">
            Repair from signals
          </h2>
          <p className="mt-1 text-xs leading-5 text-foreground-secondary">
            {hasProjectRepairs
              ? "Project gaps ranked by what reviewers opened, clicked, or verified."
              : "Start with one visible project, then signals will rank repairs here."}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {items.length > 0 ? (
          items.map((item, index) => {
            const repairItem = isSignalRepairItem(item) ? item : null;

            return (
              <Link
                key={repairItem?.id ?? item.title}
                href={item.href}
                className="group block rounded-panel border border-glass-border bg-glass-fill px-4 py-3 transition-colors hover:border-glass-border-hover hover:bg-glass-fill-elevated"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-glass-border bg-background text-xs font-semibold text-foreground-secondary">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    {repairItem && (
                      <span className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="max-w-full truncate rounded-full border border-glass-border bg-background px-2 py-1 text-[11px] font-semibold text-foreground-secondary">
                          {repairItem.projectTitle}
                        </span>
                        <span className="rounded-full border border-glass-border bg-glass-fill px-2 py-1 text-[11px] text-foreground-tertiary">
                          {repairItem.signal}
                        </span>
                        <span className="rounded-full border border-glass-border bg-glass-fill px-2 py-1 text-[11px] text-foreground-tertiary">
                          {repairItem.gap}
                        </span>
                      </span>
                    )}
                    <span className="block text-sm font-semibold text-foreground">
                      {item.title}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-foreground-secondary">
                      {item.body}
                    </span>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                      {item.action}
                      <ArrowUpRight
                        size={13}
                        strokeWidth={1.7}
                        className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </span>
                  </span>
                </div>
              </Link>
            );
          })
        ) : (
          <EmptyPanel
            title="No urgent repairs"
            body="Your projects have the core evidence pieces covered. Send the strongest one again and use the next signal to decide what deserves attention."
          />
        )}
      </div>
    </Surface>
  );
}

function ReferrerRow({
  domain,
  count,
  rank,
  max,
}: {
  domain: string;
  count: number;
  rank: number;
  max: number;
}) {
  return (
    <div className="rounded-panel border border-glass-border bg-glass-fill p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {rank}. {domain}
          </p>
          <p className="mt-1 text-xs text-foreground-secondary">
            {count} view{count === 1 ? "" : "s"}
          </p>
        </div>
        <span className="shrink-0 text-xs text-foreground-secondary">
          {Math.round((count / Math.max(max, 1)) * 100)}%
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full bg-white/70"
          style={{ width: `${Math.max(4, (count / Math.max(max, 1)) * 100)}%` }}
        />
      </div>
    </div>
  );
}

function EmptyPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-panel border border-dashed border-glass-border bg-glass-fill px-4 py-5">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-2 text-sm leading-6 text-foreground-secondary">{body}</p>
    </div>
  );
}
