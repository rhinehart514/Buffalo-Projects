"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  SendOrderPanel,
  type UseGoalKit,
  type UseGoalOption,
  UsableProjectsPanel,
  UseThisProofPanel,
  publicProjectPath,
} from "../components/UseProofPanels";
import { useAppData } from "../hooks/useAppData";

import {
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import type { Builder, LaunchGoal, Project } from "@/types/accelerator";

const USE_GOALS: UseGoalOption[] = [
  {
    value: "internship",
    label: "Internship",
    audience: "Recruiter",
    description: "Lead with the strongest project and the skills it shows.",
  },
  {
    value: "mentor",
    label: "Mentor",
    audience: "Advisor",
    description: "Ask for a specific review of the density gap or next move.",
  },
  {
    value: "grant",
    label: "Grant",
    audience: "Reviewer",
    description: "Emphasize outcome, evidence, and why the work matters.",
  },
  {
    value: "collaborators",
    label: "Collaborator",
    audience: "Builder",
    description: "Show what exists and the concrete help you want next.",
  },
  {
    value: "users",
    label: "Users",
    audience: "Tester",
    description: "Invite someone to try the live artifact and report signal.",
  },
  {
    value: "demo_day",
    label: "Demo day",
    audience: "Room",
    description: "Make the project inspectable before and after the demo.",
  },
  {
    value: "accelerator",
    label: "Program",
    audience: "Operator",
    description: "Connect the project page to momentum, learning, and ask.",
  },
];

function dateToTime(value: Date | string | undefined | null) {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function projectProofLabel(project: Project | null) {
  return project ? project.title : "project-backed project page";
}

function projectEvidenceLine(project: Project | null) {
  if (!project) {
    return "projects, evidence, vouches, and current asks";
  }
  const evidence = [
    project.projectUrl ? "live artifact" : null,
    project.githubRepoUrl ? "repo" : null,
    project.proofStatements?.length ? "what-this-shows statement" : null,
    project.currentAsk ? "current ask" : null,
  ].filter(Boolean);
  return evidence.length > 0 ? evidence.join(", ") : "evidence and context";
}

function witnessClaimLine(project: Project | null) {
  if (!project) {
    return "the work they directly saw";
  }
  return (
    project.proofStatements?.find((statement) => statement.trim().length > 0) ??
    project.currentAsk ??
    project.description ??
    project.title
  );
}

function buildWitnessRequest({
  goal,
  project,
}: {
  goal: UseGoalOption;
  project: Project | null;
}) {
  if (!project) {
    return {
      title: "Request a witness vouch",
      body: "Ask someone to verify the real work they directly saw before you send the profile broadly.",
      note: `Witness request for ${goal.label.toLowerCase()} project`,
    };
  }

  const claim = witnessClaimLine(project);
  const note = `Vouch for ${project.title}: ${claim}`.slice(0, 200);

  return {
    title: "Request project witness",
    body: `Ask someone to verify this claim for ${project.title}: ${claim}`,
    note,
    projectId: project.id,
  };
}

function buildGoalKit({
  builder,
  goal,
  project,
  link,
}: {
  builder: Builder;
  goal: UseGoalOption;
  project: Project | null;
  link: string;
}): UseGoalKit {
  const builderName = builder.name || "I";
  const projectLabel = projectProofLabel(project);
  const evidenceLine = projectEvidenceLine(project);
  const proofLine = `Here is my Buffalo project link for ${projectLabel}: ${link}`;

  const snippets: Record<LaunchGoal, string> = {
    internship: `${proofLine}\n\nIt shows ${evidenceLine}, plus the work behind the skills I would bring to the role.`,
    mentor: `${proofLine}\n\nCould you review the project page and tell me the one gap I should fix before I send it to someone external?`,
    grant: `${proofLine}\n\nI am using it to make the project, outcome, evidence, and next ask inspectable for reviewers.`,
    collaborators: `${proofLine}\n\nThe clearest place to help is the current ask. If this seems useful, I would love feedback or a collaborator intro.`,
    users: `${proofLine}\n\nIf you have a minute, try the live artifact or inspect the project page and tell me what feels unclear or useful.`,
    demo_day: `${proofLine}\n\nThis is the inspectable project page behind the demo: what I built, what makes it believable, and what I am asking for next.`,
    accelerator: `${proofLine}\n\nIt captures the work, momentum, evidence, and learning behind ${builderName === "I" ? "my" : `${builderName}'s`} current project ask.`,
  };

  const nextActions: Record<LaunchGoal, string> = {
    internship: "Send the project link with one role-specific sentence.",
    mentor: "Ask for one concrete density gap, not broad feedback.",
    grant: "Check that outcome evidence and current ask are specific.",
    collaborators: "Point directly at the help wanted or open role.",
    users: "Lead with the live artifact and watch for click signal.",
    demo_day: "Pair the link with the demo and vouch request.",
    accelerator: "Tie momentum to the program's selection criteria.",
  };

  return {
    goal,
    linkLabel: project ? "strongest project link" : "profile project link",
    snippet: snippets[goal.value],
    nextAction: nextActions[goal.value],
  };
}

export default function AppUsePage() {
  const { viewState, builder, projects } = useAppData();
  const [vouchLoading, setVouchLoading] = useState(false);
  const [origin, setOrigin] = useState("https://buffaloprojects.com");
  const [selectedGoal, setSelectedGoal] = useState<LaunchGoal>("internship");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const shareableProjects = useMemo(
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
  const strongestShareableProject = shareableProjects[0] ?? null;
  const strongestProject = strongestShareableProject ?? projects[0] ?? null;
  const selectedGoalOption =
    USE_GOALS.find((goal) => goal.value === selectedGoal) ?? USE_GOALS[0]!;
  const witnessRequest = useMemo(
    () =>
      buildWitnessRequest({
        goal: selectedGoalOption,
        project: strongestProject,
      }),
    [selectedGoalOption, strongestProject],
  );

  const copyText = useCallback(async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  }, []);

  const copyVouchLink = useCallback(async () => {
    if (vouchLoading) {
      return;
    }
    setVouchLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/builder/me/vouch-tokens", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          note: witnessRequest.note,
          ...(witnessRequest.projectId
            ? { projectId: witnessRequest.projectId }
            : {}),
        }),
      });
      if (!res.ok) {
        throw new Error("Unable to create vouch link");
      }
      const data = (await res.json()) as { url: string };
      await copyText("Vouch link", data.url);
    } catch {
      toast.error("Couldn't create vouch link. Try again.");
    } finally {
      setVouchLoading(false);
    }
  }, [copyText, vouchLoading, witnessRequest]);

  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1100px]">
        <Skeleton variant="card" className="h-[420px] max-w-[1100px]" />
      </PageShell>
    );
  }

  if (viewState === "error" || viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Use project is unavailable"
          description="We could not load your project page. Refresh your session, then come back to package a project for the next external goal."
          action={{ label: "Review settings", href: "/app/settings" }}
        />
      </PageShell>
    );
  }

  const publicUrl = `${origin}/b/${builder.handle}`;
  const projectUrl =
    strongestShareableProject && builder.handle
      ? `${origin}${publicProjectPath(builder.handle, strongestShareableProject)}`
      : null;
  const goalKit = buildGoalKit({
    builder,
    goal: selectedGoalOption,
    project: strongestShareableProject,
    link: projectUrl ?? publicUrl,
  });
  const builderDisplayName = builder.name || "Builder";
  const emailSnippet = goalKit.snippet;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(
    `${builderDisplayName}'s ${selectedGoalOption.label.toLowerCase()} project`,
  )}&body=${encodeURIComponent(emailSnippet)}`;

  return (
    <PageShell contentClassName="max-w-[1100px]">
      <PageHeader
        eyebrow="Use"
        title="Package a project for a real next step."
        description="Choose the situation, copy the right artifact, request validation, or route the work toward an opportunity or cohort."
        actions={
          <Button asChild variant="secondary" leftIcon={<ExternalLink />}>
            <Link href={`/b/${builder.handle}`}>Open project page</Link>
          </Button>
        }
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <UseThisProofPanel
          builder={builder}
          publicUrl={publicUrl}
          strongestProject={strongestProject}
          strongestProjectUrl={projectUrl}
          projectLinkAvailable={Boolean(projectUrl)}
          goalOptions={USE_GOALS}
          selectedGoal={selectedGoal}
          goalKit={goalKit}
          witnessRequest={witnessRequest}
          onGoalChange={setSelectedGoal}
          vouchLoading={vouchLoading}
          mailtoHref={mailtoHref}
          onCopyProofLink={() => void copyText("Project page link", publicUrl)}
          onCopyProjectLink={() => {
            if (!projectUrl) {
              toast.error("Publish or link-share a project before copying it.");
              return;
            }
            void copyText("Project link", projectUrl);
          }}
          onCopySendSnippet={() =>
            void copyText("Goal snippet", goalKit.snippet)
          }
          onCopyVouchLink={() => void copyVouchLink()}
        />

        <aside className="space-y-5">
          <SendOrderPanel />
          <UsableProjectsPanel
            builderHandle={builder.handle}
            projects={shareableProjects}
          />
        </aside>
      </div>
    </PageShell>
  );
}
