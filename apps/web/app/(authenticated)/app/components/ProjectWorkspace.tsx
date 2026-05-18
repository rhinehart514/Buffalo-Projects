"use client";

import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clipboard,
  Code2,
  Copy,
  BookOpen,
  Download,
  FileText,
  FileQuestion,
  Github,
  Globe2,
  Link2,
  LockKeyhole,
  MessageSquareText,
  Rocket,
  Save,
  Send,
  Share2,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useAppData } from "../hooks/useAppData";

import {
  deriveApplicationAssets,
  deriveGoalReadiness,
  deriveInterviewDefensePack,
  deriveProofStatements,
  deriveReadiness,
  entriesForProject,
  milestonesForProject,
  nextBestAction,
  vouchesForProject,
  type GoalReadiness,
  type InterviewDefensePack,
  type ReadinessItem,
} from "./proof-model";

import {
  Badge,
  Button,
  EvidenceRail,
  EvidenceReviewDrawer,
  Input,
  PageShell,
  ProjectClaimHeader,
  ProofTimeline,
  ReadinessGate,
  SendKit,
  Skeleton,
  Surface,
  Textarea,
  TrustGapCard,
  type ProofTimelineEvidence,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import {
  projectProofFileName,
  projectProofMarkdown,
  projectReadmeSnippet,
} from "@/lib/proofExport";
import type {
  Campaign,
  CampaignChannel,
  Launch,
  LaunchGoal,
  Project,
  ProjectPrivacy,
  ProjectUpdate,
  ResponseEvent,
} from "@/types/accelerator";

type SectionKey =
  | "overview"
  | "proof"
  | "milestones"
  | "github"
  | "readiness"
  | "launch"
  | "distribution"
  | "application-kit"
  | "interview"
  | "settings";

const SECTIONS: Array<{
  key: SectionKey;
  label: string;
  icon: typeof Clipboard;
  hrefKey: "build" | "project" | "share" | "improve";
}> = [
  {
    key: "overview",
    label: "Build",
    icon: Clipboard,
    hrefKey: "build",
  },
  { key: "proof", label: "Project", icon: ShieldCheck, hrefKey: "project" },
  {
    key: "distribution",
    label: "Use",
    icon: Send,
    hrefKey: "share",
  },
  {
    key: "readiness",
    label: "Improve",
    icon: CheckCircle2,
    hrefKey: "improve",
  },
];

const PRIVACY_OPTIONS = [
  {
    value: "private",
    label: "Private",
    icon: LockKeyhole,
    description: "Only you can use this workspace.",
  },
  {
    value: "link",
    label: "Link-only",
    icon: Link2,
    description: "Anyone with the exact URL can review it.",
  },
  {
    value: "public",
    label: "Public",
    icon: Globe2,
    description: "Visible from your public builder page.",
  },
] satisfies Array<{
  value: ProjectPrivacy;
  label: string;
  icon: typeof Clipboard;
  description: string;
}>;

const LAUNCH_GOALS = [
  { value: "mentor", label: "Mentor", audience: "mentor" },
  { value: "internship", label: "Internship", audience: "recruiter" },
  { value: "grant", label: "Grant", audience: "grant reviewer" },
  { value: "accelerator", label: "Founder program", audience: "operator" },
  { value: "users", label: "Users", audience: "early user" },
  { value: "collaborators", label: "Collaborators", audience: "collaborator" },
  { value: "demo_day", label: "Demo day", audience: "demo-day reviewer" },
] satisfies Array<{
  value: LaunchGoal;
  label: string;
  audience: string;
}>;

function launchGoalMeta(goal: LaunchGoal) {
  return LAUNCH_GOALS.find((item) => item.value === goal) ?? LAUNCH_GOALS[0]!;
}

function projectClaimForWitness(project: Project) {
  return (
    project.proofStatements?.find((statement) => statement.trim().length > 0) ??
    project.currentAsk ??
    project.description ??
    project.title
  );
}

function projectSendMessage({
  project,
  goal,
  fullHref,
}: {
  project: Project;
  goal: (typeof LAUNCH_GOALS)[number];
  fullHref: string | null;
}) {
  const linkLine = fullHref
    ? `Here is my Buffalo project page for ${project.title}: ${fullHref}`
    : `Here is my Buffalo project page for ${project.title}.`;
  const claim = project.proofStatements?.[0] ?? project.description;
  const ask = project.currentAsk;
  const goalLine = `I am sending it for ${goal.label.toLowerCase()} review, so the most useful thing to inspect first is the project evidence and what it shows for a ${goal.audience}.`;

  return [linkLine, claim ? `What this shows: ${claim}` : null, ask, goalLine]
    .filter(Boolean)
    .join("\n\n");
}

const CAMPAIGN_CHANNELS = [
  { value: "direct", label: "Direct" },
  { value: "email", label: "Email" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "mentor", label: "Mentor" },
  { value: "application", label: "Application" },
  { value: "resume", label: "Resume" },
  { value: "qr", label: "QR" },
] satisfies Array<{ value: CampaignChannel; label: string }>;

const VALID_SECTIONS = new Set(SECTIONS.map((section) => section.key));

function normalizeSection(section: string): SectionKey {
  if (section === "build") {
    return "overview";
  }
  if (section === "project") {
    return "proof";
  }
  if (section === "share") {
    return "distribution";
  }
  if (section === "improve") {
    return "readiness";
  }
  return VALID_SECTIONS.has(section as SectionKey)
    ? (section as SectionKey)
    : "overview";
}

function projectWorkspaceHref(project: Project) {
  return `/app/${project.id}`;
}

function dateText(value: Date | string | undefined) {
  if (!value) {
    return "No activity yet";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No activity yet";
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function readinessVariant(level: ReadinessItem["level"]) {
  if (level === "Strong") {
    return "success";
  }
  if (level === "Medium") {
    return "warning";
  }
  return "destructive";
}

function readinessScore(items: ReadinessItem[]) {
  const points = items.reduce((total, item) => {
    if (item.level === "Strong") {
      return total + 2;
    }
    if (item.level === "Medium") {
      return total + 1;
    }
    return total;
  }, 0);
  return Math.round((points / (items.length * 2)) * 100);
}

function readinessLabel(score: number) {
  if (score >= 86) {
    return "Ready to send";
  }
  if (score >= 68) {
    return "Strong";
  }
  if (score >= 42) {
    return "Medium";
  }
  return "Needs evidence";
}

function readinessBadgeVariant(score: number) {
  if (score >= 86) {
    return "success";
  }
  if (score >= 68) {
    return "info";
  }
  if (score >= 42) {
    return "warning";
  }
  return "destructive";
}

function visibilityLabel(project: Project) {
  if (project.privacy === "public") {
    return "Public";
  }
  if (project.privacy === "link") {
    return "Link-only";
  }
  if (project.privacy === "encrypted") {
    return "Encrypted";
  }
  return "Private";
}

function visibilityDescription(project: Project) {
  if (project.privacy === "public") {
    return "Listed on your public builder page and open to reviewers.";
  }
  if (project.privacy === "link") {
    return "Not listed publicly; anyone with the link can inspect it.";
  }
  if (project.privacy === "encrypted") {
    return "Locked down with encrypted project details.";
  }
  return "Only visible inside your authenticated workspace.";
}

function visibilityBadgeVariant(project: Project) {
  if (project.privacy === "public") {
    return "success";
  }
  if (project.privacy === "link") {
    return "info";
  }
  if (project.privacy === "encrypted") {
    return "warning";
  }
  return "secondary";
}

function proofPageHref(handle: string | undefined, project: Project) {
  if (!handle) {
    return null;
  }
  const path = `/b/${handle}/${project.slug || project.id}`;
  if (project.privacy === "link" && project.shareToken) {
    return `${path}?token=${encodeURIComponent(project.shareToken)}`;
  }
  return path;
}

function getShareableHref(href: string | null, project: Project) {
  if (
    !href ||
    project.privacy === "private" ||
    project.privacy === "encrypted"
  ) {
    return null;
  }
  if (typeof window === "undefined") {
    return href;
  }
  return `${window.location.origin}${href}`;
}

async function copyText(value: string, successMessage: string) {
  await navigator.clipboard.writeText(value);
  toast.success(successMessage);
}

function downloadTextFile(filename: string, value: string) {
  const blob = new Blob([value], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function normalizeSupportingEvidenceLink(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    return `https://${trimmed}`;
  }
  return "";
}

function evidenceLinkLabel(value: string) {
  try {
    const url = new URL(normalizeSupportingEvidenceLink(value) || value);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function WorkspaceInput({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
        {label}
      </span>
      {multiline ? (
        <Textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={5}
          className="mt-2 rounded-input text-sm"
        />
      ) : (
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="mt-2 rounded-input text-sm"
        />
      )}
    </label>
  );
}

function ProjectTopBar({
  project,
  proofHref,
  readinessScoreValue,
  readinessLabelText,
  missingCount,
  savingPrivacy,
  onPrivacyChange,
}: {
  project: Project;
  proofHref: string | null;
  readinessScoreValue: number;
  readinessLabelText: string;
  missingCount: number;
  savingPrivacy: ProjectPrivacy | null;
  onPrivacyChange: (privacy: ProjectPrivacy) => void;
}) {
  const shareableHref = getShareableHref(proofHref, project);
  const activeOption =
    PRIVACY_OPTIONS.find((option) => option.value === project.privacy) ??
    PRIVACY_OPTIONS[0];
  const ActiveIcon = activeOption?.icon ?? LockKeyhole;

  return (
    <Surface
      variant="raised"
      radius="lg"
      padding="md"
      className="mb-5 lg:sticky lg:top-3 lg:z-30"
    >
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={visibilityBadgeVariant(project)}
              size="md"
              animated={false}
              className="rounded-full"
            >
              <ActiveIcon className="mr-1 h-3.5 w-3.5" />
              {visibilityLabel(project)}
            </Badge>
            <Badge
              variant={readinessBadgeVariant(readinessScoreValue)}
              size="md"
              animated={false}
              className="rounded-full"
            >
              {readinessLabelText} - {readinessScoreValue}/100
            </Badge>
            {missingCount > 0 && (
              <Badge
                variant="warning"
                size="md"
                animated={false}
                className="rounded-full"
              >
                {missingCount} gap{missingCount === 1 ? "" : "s"}
              </Badge>
            )}
          </div>
          <p className="mt-2 truncate text-sm font-medium text-foreground">
            {project.title}
          </p>
          <p className="mt-1 text-xs leading-5 text-foreground-secondary">
            {visibilityDescription(project)}
          </p>
        </div>

        <div className="flex flex-col gap-3 xl:items-end">
          <div className="flex flex-wrap gap-2">
            <Button
              asChild
              variant="secondary"
              size="sm"
              leftIcon={<ArrowUpRight />}
              className={
                shareableHref ? undefined : "pointer-events-none opacity-50"
              }
              aria-disabled={!shareableHref}
            >
              <Link href={proofHref ?? projectWorkspaceHref(project)}>
                Preview
              </Link>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Copy />}
              disabled={!shareableHref}
              onClick={() => {
                if (!shareableHref) {
                  return;
                }
                void copyText(shareableHref, "Project link copied.");
              }}
            >
              Copy link
            </Button>
            <Button asChild size="sm" leftIcon={<Share2 />}>
              <Link href={projectWorkspaceHref(project)}>Use</Link>
            </Button>
          </div>

          <Surface
            variant="solid"
            radius="md"
            padding="none"
            className="grid grid-cols-3 gap-1 p-1"
            aria-label="Publish state"
          >
            {PRIVACY_OPTIONS.map((option) => {
              const active = project.privacy === option.value;
              const Icon = option.icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={savingPrivacy !== null || active}
                  onClick={() => onPrivacyChange(option.value)}
                  className={`flex min-h-8 items-center justify-center gap-1.5 rounded-control px-2 text-xs font-medium transition-colors disabled:cursor-default ${
                    active
                      ? "bg-foreground text-background"
                      : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground disabled:opacity-60"
                  }`}
                  aria-pressed={active}
                  title={option.description}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {savingPrivacy === option.value ? "Saving" : option.label}
                  </span>
                </button>
              );
            })}
          </Surface>
        </div>
      </div>
    </Surface>
  );
}

function OverviewSection({
  project,
  onProjectUpdated,
}: {
  project: Project;
  onProjectUpdated: (project: Project) => void;
}) {
  const [draft, setDraft] = useState({
    title: project.title ?? "",
    description: project.description ?? "",
    stage: project.stage ?? "",
    builderRole: project.builderRole ?? "",
    category: project.category ?? "",
    currentAsk: project.currentAsk ?? "",
    projectUrl: project.projectUrl ?? "",
    githubRepoUrl: project.githubRepoUrl ?? "",
    supportingLinks: project.evidenceBindings?.customUrls ?? [],
    primarySkills: (project.primarySkills ?? []).join(", "),
  });
  const [supportingLinkInput, setSupportingLinkInput] = useState("");
  const [saving, setSaving] = useState(false);

  function addSupportingLink() {
    const link = normalizeSupportingEvidenceLink(supportingLinkInput);
    if (!link) {
      toast.error("Paste a URL for supporting evidence.");
      return;
    }
    if (draft.supportingLinks.includes(link)) {
      setSupportingLinkInput("");
      return;
    }
    setDraft((prev) => ({
      ...prev,
      supportingLinks: [...prev.supportingLinks, link].slice(0, 10),
    }));
    setSupportingLinkInput("");
  }

  function removeSupportingLink(link: string) {
    setDraft((prev) => ({
      ...prev,
      supportingLinks: prev.supportingLinks.filter((item) => item !== link),
    }));
  }

  async function save() {
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch(`/api/builder/projects/${project.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: draft.title,
          description: draft.description,
          stage: draft.stage,
          builderRole: draft.builderRole,
          category: draft.category,
          currentAsk: draft.currentAsk,
          projectUrl: draft.projectUrl,
          githubRepoUrl: draft.githubRepoUrl,
          evidenceBindings: {
            ...(project.evidenceBindings ?? {}),
            customUrls: draft.supportingLinks,
          },
          primarySkills: draft.primarySkills
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        toast.error("Could not save project.");
        return;
      }
      const data = (await res.json()) as { project: Project };
      onProjectUpdated(data.project);
      toast.success("Project updated.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Surface variant="raised" radius="lg" padding="xl" className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Basic truth</h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          Concrete facts reviewers inherit everywhere else — keep URLs and asks
          specific.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <WorkspaceInput
          label="Project name"
          value={draft.title}
          onChange={(title) => setDraft((prev) => ({ ...prev, title }))}
        />
        <WorkspaceInput
          label="Stage"
          value={draft.stage}
          onChange={(stage) => setDraft((prev) => ({ ...prev, stage }))}
        />
        <WorkspaceInput
          label="Builder role"
          value={draft.builderRole}
          onChange={(builderRole) =>
            setDraft((prev) => ({ ...prev, builderRole }))
          }
        />
        <WorkspaceInput
          label="Category"
          value={draft.category}
          onChange={(category) => setDraft((prev) => ({ ...prev, category }))}
        />
        <WorkspaceInput
          label="Live URL"
          value={draft.projectUrl}
          onChange={(projectUrl) =>
            setDraft((prev) => ({ ...prev, projectUrl }))
          }
        />
        <WorkspaceInput
          label="GitHub URL"
          value={draft.githubRepoUrl}
          onChange={(githubRepoUrl) =>
            setDraft((prev) => ({ ...prev, githubRepoUrl }))
          }
        />
      </div>
      <Surface variant="solid" radius="md" padding="md">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
              Supporting evidence links
            </p>
            <p className="mt-1 max-w-[640px] text-sm leading-6 text-foreground-secondary">
              Attach docs, decks, Figma prototypes, Loom demos, research, or
              datasets that should appear as inspectable project evidence.
            </p>
          </div>
          <span className="text-xs text-foreground-secondary">
            {draft.supportingLinks.length}/10 linked
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Input
            type="url"
            value={supportingLinkInput}
            onChange={(event) => setSupportingLinkInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addSupportingLink();
              }
            }}
            placeholder="https://figma.com/file/... or docs.google.com/..."
            className="rounded-input text-sm"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={addSupportingLink}
            disabled={draft.supportingLinks.length >= 10}
          >
            Add link
          </Button>
        </div>

        {draft.supportingLinks.length > 0 ? (
          <div className="mt-4 grid gap-2 md:grid-cols-2">
            {draft.supportingLinks.map((link) => (
              <div
                key={link}
                className="flex min-w-0 items-center justify-between gap-3 rounded-input border border-glass-border bg-background/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {evidenceLinkLabel(link)}
                  </p>
                  <p className="truncate text-xs text-foreground-secondary">
                    {link}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeSupportingLink(link)}
                  className="shrink-0 rounded-full border border-glass-border px-2 py-1 text-xs text-foreground-secondary transition-colors hover:border-glass-border-hover hover:text-foreground"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-foreground-secondary">
            No supporting artifacts attached yet.
          </p>
        )}
      </Surface>
      <WorkspaceInput
        label="Primary skills"
        value={draft.primarySkills}
        onChange={(primarySkills) =>
          setDraft((prev) => ({ ...prev, primarySkills }))
        }
      />
      <WorkspaceInput
        label="Description"
        value={draft.description}
        onChange={(description) =>
          setDraft((prev) => ({ ...prev, description }))
        }
        multiline
      />
      <WorkspaceInput
        label="Current ask"
        value={draft.currentAsk}
        onChange={(currentAsk) => setDraft((prev) => ({ ...prev, currentAsk }))}
      />
      <Button
        onClick={() => void save()}
        isLoading={saving}
        leftIcon={<Save />}
      >
        Save overview
      </Button>
    </Surface>
  );
}

function ProofStatementsEditor({
  project,
  proofStatements,
  entries,
  milestones,
  readiness,
}: {
  project: Project;
  proofStatements: string[];
  entries: ReturnType<typeof entriesForProject>;
  milestones: ReturnType<typeof milestonesForProject>;
  readiness: ReadinessItem[];
}) {
  const [inspectedEvidence, setInspectedEvidence] =
    useState<ProofTimelineEvidence | null>(null);
  const evidence: ProofTimelineEvidence[] = [];
  if (project.projectUrl) {
    evidence.push({
      id: "live-demo",
      title: "Live demo",
      sourceType: "Live artifact",
      description: project.projectUrl,
      state: "verified" as const,
      icon: <Globe2 aria-hidden />,
    });
  }
  if (project.githubRepoUrl) {
    evidence.push({
      id: "github-repo",
      title: "GitHub repo",
      sourceType: "Repository",
      description: project.githubRepoUrl,
      state: "verified" as const,
      icon: <Github aria-hidden />,
    });
  }
  evidence.push(
    ...(project.evidenceBindings?.customUrls ?? [])
      .slice(0, 6)
      .map<ProofTimelineEvidence>((url, index) => ({
        id: `supporting-link-${index}`,
        title: evidenceLinkLabel(url),
        sourceType: "Supporting link",
        description: url,
        state: "verified" as const,
        icon: <Link2 aria-hidden />,
      })),
  );
  if (project.metricLabel && project.metricValue) {
    evidence.push({
      id: "project-metric",
      title: project.metricLabel,
      sourceType: "Metric",
      description: project.metricValue,
      state: "verified" as const,
      icon: <BarChart3 aria-hidden />,
    });
  }
  evidence.push(
    ...entries.slice(0, 6).map<ProofTimelineEvidence>((entry, index) => ({
      id: `work-entry-${entry.id ?? index}`,
      title: entry.title,
      sourceType: entry.source.replaceAll("_", " "),
      description: entry.annotation ?? entry.title,
      state: "verified" as const,
      freshness: dateText(entry.createdAt),
      icon: <Activity aria-hidden />,
    })),
  );
  const proofQuestions = readiness.slice(0, 4).map((item) => ({
    id: item.label,
    question: `Can a reviewer trust the ${item.label.toLowerCase()}?`,
    answer:
      item.level === "Strong"
        ? item.detail
        : `${item.detail} Next: ${item.nextAction}`,
    state: item.level === "Strong" ? ("answered" as const) : ("open" as const),
  }));
  const timelineEvidence = evidence.map((item) => ({
    ...item,
    onClick: () => setInspectedEvidence(item),
  }));
  const drawerVisibility =
    project.privacy === "public"
      ? "public"
      : project.privacy === "link"
        ? "link-only"
        : "private";
  const inspectedEvidenceHref = normalizeSupportingEvidenceLink(
    inspectedEvidence?.description ?? "",
  );

  return (
    <div className="space-y-5">
      <PacketSourceMap project={project} entries={entries} />
      <ProofTimeline
        strongestArtifact={
          project.projectUrl ??
          project.githubRepoUrl ??
          proofStatements[0] ??
          "Add a live artifact, repo, or clear proof statement."
        }
        milestones={milestones.slice(0, 5).map((milestone) => ({
          id: milestone.id,
          title: milestone.shipped,
          description: [
            milestone.learned ? `Learned: ${milestone.learned}` : null,
            milestone.next ? `Next: ${milestone.next}` : null,
          ]
            .filter(Boolean)
            .join(" "),
          date: dateText(milestone.createdAt),
        }))}
        evidence={timelineEvidence}
        questions={proofQuestions}
      />
      <EvidenceReviewDrawer
        open={Boolean(inspectedEvidence)}
        onOpenChange={(open) => {
          if (!open) {
            setInspectedEvidence(null);
          }
        }}
        title={inspectedEvidence?.title ?? "Evidence"}
        source={inspectedEvidence?.sourceType ?? "Project evidence"}
        provenance={inspectedEvidence?.description ?? "No source detail yet."}
        visibility={drawerVisibility}
        contribution={
          inspectedEvidence
            ? `${inspectedEvidence.title} supports the project claim reviewers inspect on this page.`
            : "This evidence supports the project claim."
        }
        risk={
          inspectedEvidence?.state === "weak"
            ? "This evidence may need clearer context before sending."
            : inspectedEvidence?.state === "missing-source"
              ? "This evidence needs a source before reviewers can trust it."
              : undefined
        }
        actions={
          inspectedEvidenceHref ? (
            <Button asChild size="sm" variant="secondary">
              <a
                href={inspectedEvidenceHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open source
              </a>
            </Button>
          ) : (
            <Button asChild size="sm" variant="secondary">
              <Link href={projectWorkspaceHref(project)}>Edit evidence</Link>
            </Button>
          )
        }
      />
      <Surface variant="panel" radius="lg" padding="lg">
        <h2 className="text-lg font-semibold text-foreground">
          What this shows
        </h2>
        <div className="mt-4 space-y-3">
          {proofStatements.map((statement) => (
            <Surface
              key={statement}
              variant="solid"
              radius="sm"
              padding="md"
              className="text-sm"
            >
              {statement}
            </Surface>
          ))}
        </div>
      </Surface>
    </div>
  );
}

type PacketSourceState = "attached" | "missing";

interface PacketSourceItem {
  id: string;
  label: string;
  detail: string;
  state: PacketSourceState;
  icon: LucideIcon;
  href: string;
  external?: boolean;
}

function PacketSourceMap({
  project,
  entries,
}: {
  project: Project;
  entries: ReturnType<typeof entriesForProject>;
}) {
  const githubEntries = entries.filter((entry) =>
    entry.source.startsWith("github"),
  );
  const customUrlCount = project.evidenceBindings?.customUrls?.length ?? 0;
  const cards: PacketSourceItem[] = [
    {
      id: "live",
      label: "Live artifact",
      detail: project.projectUrl
        ? project.projectUrl
        : "Add a demo, prototype, site, or shipped URL.",
      state: project.projectUrl ? "attached" : "missing",
      icon: Globe2,
      href: project.projectUrl || projectWorkspaceHref(project),
      external: Boolean(project.projectUrl),
    },
    {
      id: "repo",
      label: "Repository",
      detail: project.githubRepoUrl
        ? githubEntries.length > 0
          ? `${githubEntries.length} repo update${
              githubEntries.length === 1 ? "" : "s"
            } captured.`
          : project.githubRepoUrl
        : "Bind the repo that shows implementation work.",
      state: project.githubRepoUrl ? "attached" : "missing",
      icon: Github,
      href: project.githubRepoUrl || projectWorkspaceHref(project),
      external: Boolean(project.githubRepoUrl),
    },
    {
      id: "updates",
      label: "Raw work",
      detail:
        entries.length > 0
          ? `${entries.length} work update${entries.length === 1 ? "" : "s"} compiled into this project page.`
          : "Capture a shipped update, decision, metric, or screenshot note.",
      state: entries.length > 0 ? "attached" : "missing",
      icon: Activity,
      href: "/app",
    },
    {
      id: "links",
      label: "Extra evidence",
      detail:
        customUrlCount > 0
          ? `${customUrlCount} supporting source link${
              customUrlCount === 1 ? "" : "s"
            } bound.`
          : "Attach docs, decks, screenshots, research, or validation links.",
      state: customUrlCount > 0 ? "attached" : "missing",
      icon: Link2,
      href: projectWorkspaceHref(project),
    },
  ];

  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Project source map
          </h2>
          <p className="mt-1 max-w-[680px] text-sm leading-6 text-foreground-secondary">
            These are the sources Buffalo can compile into a dense, inspectable
            project page.
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href="/app/settings">Manage sources</Link>
        </Button>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-4">
        {cards.map((card) => (
          <PacketSourceCard key={card.id} card={card} />
        ))}
      </div>
    </Surface>
  );
}

function PacketSourceCard({ card }: { card: PacketSourceItem }) {
  const Icon = card.icon;
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className={`inline-flex h-9 w-9 items-center justify-center rounded-overlay border ${
            card.state === "attached"
              ? "border-success/30 bg-success/10 text-success"
              : "border-warning/30 bg-warning/10 text-warning"
          }`}
        >
          <Icon size={16} strokeWidth={1.7} />
        </span>
        <span
          className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
            card.state === "attached"
              ? "bg-success/10 text-success"
              : "bg-warning/10 text-warning"
          }`}
        >
          {card.state === "attached" ? "Attached" : "Missing"}
        </span>
      </div>
      <p className="mt-4 text-sm font-semibold text-foreground">{card.label}</p>
      <p className="mt-2 line-clamp-2 text-xs leading-5 text-foreground-secondary">
        {card.detail}
      </p>
    </>
  );
  if (card.external) {
    return (
      <Surface
        as="a"
        href={card.href}
        target="_blank"
        rel="noopener noreferrer"
        variant="panel"
        radius="md"
        padding="md"
        interactive
        className="block min-h-[150px]"
      >
        {content}
      </Surface>
    );
  }

  return (
    <Surface
      as={Link}
      href={card.href}
      variant="panel"
      radius="md"
      padding="md"
      interactive
      className="block min-h-[150px]"
    >
      {content}
    </Surface>
  );
}

function MilestonesSection({
  milestones,
}: {
  milestones: ReturnType<typeof milestonesForProject>;
}) {
  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <h2 className="text-lg font-semibold text-foreground">
        Milestone timeline
      </h2>
      <div className="mt-5 space-y-3">
        {milestones.length > 0 ? (
          milestones.map((milestone) => (
            <Surface
              key={milestone.id}
              variant="solid"
              radius="sm"
              padding="md"
            >
              <p className="text-sm font-semibold text-foreground">
                {milestone.shipped}
              </p>
              <p className="mt-2 text-sm text-foreground-secondary">
                Learned: {milestone.learned || "No learning note yet."}
              </p>
              <p className="mt-1 text-sm text-foreground-secondary">
                Next: {milestone.next || "No next step yet."}
              </p>
              <p className="mt-3 text-xs text-foreground-secondary/75">
                {dateText(milestone.createdAt)}
              </p>
            </Surface>
          ))
        ) : (
          <p className="text-sm text-foreground-secondary">
            Add milestones from Now or from GitHub drafts.
          </p>
        )}
      </div>
    </Surface>
  );
}

function EvidenceBindings({
  project,
  entries,
}: {
  project: Project;
  entries: ReturnType<typeof entriesForProject>;
}) {
  const githubEntries = entries.filter((entry) =>
    entry.source.startsWith("github"),
  );
  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <h2 className="text-lg font-semibold text-foreground">
        GitHub translator
      </h2>
      <p className="mt-1 text-sm text-foreground-secondary">
        Repo activity becomes human-readable evidence before it appears
        publicly.
      </p>
      <div className="mt-5 space-y-3">
        {project.githubRepoUrl ? (
          <Button asChild variant="secondary" size="sm">
            <a
              href={project.githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Github size={16} />
              {project.githubRepoUrl}
              <ArrowUpRight size={14} />
            </a>
          </Button>
        ) : (
          <p className="text-sm text-foreground-secondary">
            Add a GitHub URL on Overview to activate repo evidence.
          </p>
        )}
        {githubEntries.map((entry) => (
          <Surface key={entry.id} variant="solid" radius="sm" padding="md">
            <p className="text-sm text-foreground">{entry.title}</p>
            {entry.annotation && (
              <p className="mt-1 text-sm text-foreground-secondary">
                {entry.annotation}
              </p>
            )}
          </Surface>
        ))}
      </div>
    </Surface>
  );
}

interface ReadinessRepairAction {
  href: string;
  label: string;
  surface: string;
}

function readinessRepairAction(
  projectId: string,
  item: ReadinessItem,
): ReadinessRepairAction {
  const projectPath = `/app/${projectId}`;

  switch (item.label) {
    case "Clarity":
      return {
        href: projectPath,
        label: "Edit summary",
        surface: "Build",
      };
    case "Evidence":
      return {
        href: projectPath,
        label: "Attach evidence",
        surface: "Build",
      };
    case "Specificity":
      return {
        href: projectPath,
        label: "Write concrete claim",
        surface: "Project",
      };
    case "Recency":
      return {
        href: "/app",
        label: "Log recent evidence",
        surface: "Now",
      };
    case "Skill evidence":
      return {
        href: projectPath,
        label: "Back one skill",
        surface: "Project",
      };
    case "Outcome evidence":
      return {
        href: projectPath,
        label: "Add outcome signal",
        surface: "Project",
      };
    case "External validation":
      return {
        href: projectPath,
        label: "Request witness",
        surface: "Use",
      };
    case "Send readiness":
      return {
        href: projectPath,
        label: "Create send link",
        surface: "Use",
      };
    default:
      return {
        href: projectPath,
        label: "Improve project",
        surface: "Improve",
      };
  }
}

function ReadinessPanel({
  project,
  items,
}: {
  project: Project;
  items: ReadinessItem[];
}) {
  const blockerCount = items.filter((item) => item.level === "Missing").length;
  const mediumCount = items.filter((item) => item.level === "Medium").length;
  const repairItems = items
    .filter((item) => item.level !== "Strong")
    .slice(0, 3);
  const sendReadiness =
    blockerCount > 0
      ? "Missing evidence"
      : mediumCount > 0
        ? "Medium"
        : "Strong";
  const gateStatus =
    project.privacy === "private" || project.privacy === "encrypted"
      ? "blocked"
      : blockerCount > 0 || mediumCount > 0
        ? "not-ready"
        : "ready";
  const gateChecks = items.map((item) => ({
    label: item.label,
    status:
      item.level === "Strong"
        ? ("ready" as const)
        : item.label === "Send readiness" &&
            (project.privacy === "private" || project.privacy === "encrypted")
          ? ("private" as const)
          : item.level === "Missing"
            ? ("missing" as const)
            : ("risk" as const),
    description: item.nextAction,
  }));

  return (
    <div className="space-y-5">
      <ReadinessGate
        status={gateStatus}
        title={`Project readiness: ${sendReadiness}`}
        description={
          blockerCount > 0
            ? `${blockerCount} blocker${blockerCount === 1 ? "" : "s"} must be repaired before this project is credible enough to send.`
            : mediumCount > 0
              ? "The project is close, but a few trust gaps still need clearer proof or context."
              : "No readiness blockers are currently stopping this project from being sent."
        }
        checks={gateChecks}
        nextAction={
          repairItems[0] ? (
            <Button asChild size="sm" leftIcon={<ArrowUpRight />}>
              <Link
                href={readinessRepairAction(project.id, repairItems[0]).href}
              >
                {readinessRepairAction(project.id, repairItems[0]).label}
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm" leftIcon={<Send />}>
              <Link href={projectWorkspaceHref(project)}>Use project</Link>
            </Button>
          )
        }
        secondaryAction={
          <Button asChild variant="secondary" size="sm">
            <Link href={projectWorkspaceHref(project)}>Review proof</Link>
          </Button>
        }
      />
      {repairItems.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-3">
          {repairItems.map((item) => {
            const repair = readinessRepairAction(project.id, item);
            return (
              <TrustGapCard
                key={item.label}
                title={item.label}
                severity={item.level === "Missing" ? "danger" : "warning"}
                gap={item.detail}
                whyItMatters={item.why}
                reviewerImpact={item.evidence.join(", ") || "No evidence yet."}
                repairAction={
                  <Button asChild size="sm" leftIcon={<ArrowUpRight />}>
                    <Link href={repair.href}>{repair.label}</Link>
                  </Button>
                }
              />
            );
          })}
        </div>
      )}
      <Surface variant="panel" radius="lg" padding="lg">
        <h2 className="text-lg font-semibold text-foreground">
          Readiness details
        </h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          The full proof checklist remains visible after the gate so repairs are
          inspectable.
        </p>
        <div className="mt-5 space-y-3">
          {items.map((item) => {
            const repair = readinessRepairAction(project.id, item);
            return (
              <Surface
                key={item.label}
                variant="solid"
                radius="sm"
                padding="md"
                className="grid gap-3 md:grid-cols-[140px_minmax(0,1fr)_auto]"
              >
                <div>
                  <Badge
                    variant={readinessVariant(item.level)}
                    size="md"
                    animated={false}
                    className="h-fit rounded-full font-semibold"
                  >
                    {item.level}
                  </Badge>
                  <p className="text-sm font-semibold text-foreground">
                    {item.label}
                  </p>
                </div>
                <div>
                  <p className="mt-1 text-sm text-foreground-secondary">
                    {item.detail}
                  </p>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                    Why it matters
                  </p>
                  <p className="mt-1 text-sm text-foreground-secondary">
                    {item.why}
                  </p>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                    Evidence used
                  </p>
                  <p className="mt-1 text-sm text-foreground-secondary">
                    {item.evidence.length > 0
                      ? item.evidence.join(", ")
                      : "No evidence yet."}
                  </p>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                    Next action
                  </p>
                  <p className="mt-1 text-sm text-foreground">
                    {item.nextAction}
                  </p>
                </div>
                <div className="flex items-start md:justify-end">
                  <Button
                    asChild
                    variant={item.level === "Strong" ? "secondary" : "primary"}
                    size="sm"
                    leftIcon={<ArrowUpRight />}
                  >
                    <Link href={repair.href}>{repair.label}</Link>
                  </Button>
                </div>
              </Surface>
            );
          })}
        </div>
      </Surface>
    </div>
  );
}

function ApplicationKitRow({
  label,
  initialValue,
}: {
  label: string;
  initialValue: string;
}) {
  const [value, setValue] = useState(initialValue);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(`${label} copied.`);
    setTimeout(() => setCopied(false), 2000);
  }, [value, label]);

  return (
    <Surface variant="solid" radius="sm" padding="md">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
          {label}
        </p>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => void handleCopy()}
          aria-label={`Copy ${label}`}
        >
          {copied ? (
            <>
              <Check />
              Copied
            </>
          ) : (
            <>
              <Copy />
              Copy
            </>
          )}
        </Button>
      </div>
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={3}
        className="mt-2 min-h-[92px] resize-none rounded-control border-transparent bg-transparent px-0 py-1 text-sm focus:bg-glass-fill"
      />
    </Surface>
  );
}

function ApplicationKitSection({
  assets,
  readiness,
}: {
  assets: ReturnType<typeof deriveApplicationAssets>;
  readiness: ReadinessItem[];
}) {
  const printRef = useRef<HTMLDivElement>(null);
  const evidenceUsed = readiness.flatMap((item) => item.evidence).slice(0, 6);
  const missingEvidence = readiness
    .filter((item) => item.level === "Missing")
    .map((item) => item.label.toLowerCase());

  const rows = useMemo<Array<[string, string]>>(
    () => [
      ["Application bullet", assets.resumeBullet],
      ["LinkedIn description", assets.linkedinDescription],
      ["Internship paragraph", assets.internshipParagraph],
      ["Grant summary", assets.grantSummary],
      ["Founder-program blurb", assets.founderProgramBlurb],
      ["Cold email snippet", assets.coldEmailSnippet],
    ],
    [assets],
  );

  const handleExportPdf = useCallback(() => {
    const printContent = printRef.current;
    if (!printContent) {
      return;
    }

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Please allow popups to export PDF.");
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Application Kit</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              max-width: 800px;
              margin: 40px auto;
              padding: 20px;
              color: CanvasText;
              line-height: 1.6;
            }
            h1 {
              font-family: Georgia, 'Times New Roman', serif;
              font-size: 24px;
              margin-bottom: 32px;
            }
            .section { margin-bottom: 24px; page-break-inside: avoid; }
            .label {
              font-size: 11px;
              text-transform: uppercase;
              letter-spacing: 0.08em;
              color: color-mix(in srgb, CanvasText 55%, Canvas 45%);
              margin-bottom: 8px;
            }
            .content {
              font-size: 14px;
              background: color-mix(in srgb, Canvas 94%, CanvasText 6%);
              padding: 16px;
              border-radius: 8px;
              white-space: pre-wrap;
            }
            @media print {
              body { margin: 0; padding: 20px; }
            }
          </style>
        </head>
        <body>
          <h1>Application Kit</h1>
          ${rows
            .map(
              ([label, value]) => `
            <div class="section">
              <div class="label">${label}</div>
              <div class="content">${value.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
            </div>
          `,
            )
            .join("")}
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.print();
    };
  }, [rows]);

  const handleCopyAll = useCallback(async () => {
    const text = rows
      .map(([label, value]) => `${label}:\n${value}`)
      .join("\n\n---\n\n");
    await navigator.clipboard.writeText(text);
    toast.success("All content copied.");
  }, [rows]);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
      <Surface variant="panel" radius="lg" padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Application kit
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Edit any field, then copy or export as PDF.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Copy size={14} />}
              onClick={() => void handleCopyAll()}
            >
              Copy all
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download size={14} />}
              onClick={handleExportPdf}
            >
              Export PDF
            </Button>
          </div>
        </div>
        <div ref={printRef} className="mt-5 space-y-3">
          {rows.map(([label, value]) => (
            <ApplicationKitRow key={label} label={label} initialValue={value} />
          ))}
        </div>
      </Surface>
      <Surface variant="panel" radius="lg" padding="lg" className="h-fit">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
          Using evidence
        </p>
        <div className="mt-4 space-y-2">
          {evidenceUsed.length > 0 ? (
            evidenceUsed.map((item) => (
              <div
                key={item}
                className="flex items-start gap-2 text-sm text-foreground-secondary"
              >
                <CheckCircle2
                  size={15}
                  strokeWidth={1.5}
                  className="mt-0.5 shrink-0 text-primary"
                />
                <span>{item}</span>
              </div>
            ))
          ) : (
            <p className="text-sm text-foreground-secondary">
              Add inspectable evidence before using these assets externally.
            </p>
          )}
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
          Missing
        </p>
        <p className="mt-2 text-sm text-foreground-secondary">
          {missingEvidence.length > 0
            ? missingEvidence.join(", ")
            : "No major evidence gaps."}
        </p>
      </Surface>
    </div>
  );
}

function InterviewCard({ label, content }: { label: string; content: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Surface variant="solid" radius="sm" padding="md">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
          {label}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            void navigator.clipboard.writeText(content);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>
      <p className="mt-2 text-sm text-foreground">{content}</p>
    </Surface>
  );
}

function InterviewSection({
  interviewPack,
}: {
  interviewPack: InterviewDefensePack;
}) {
  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <h2 className="text-lg font-semibold text-foreground">
        Interview defense pack
      </h2>
      <p className="mt-1 text-sm text-foreground-secondary">
        Answers derived from your project evidence. Copy and adapt for
        interviews.
      </p>
      <div className="mt-5 space-y-3">
        <InterviewCard
          label="Tell me about this project"
          content={interviewPack.tellMeAbout}
        />
        <InterviewCard
          label="Architecture explanation"
          content={interviewPack.architectureExplanation}
        />
        <InterviewCard
          label="Technical tradeoffs"
          content={interviewPack.technicalTradeoffs}
        />
        <InterviewCard
          label="Product decisions"
          content={interviewPack.productDecisions}
        />
        <InterviewCard
          label="Failure / learning story"
          content={interviewPack.failureLearningStory}
        />
        <InterviewCard
          label="What would you do differently?"
          content={interviewPack.whatWouldYouDoDifferently}
        />

        <Surface variant="solid" radius="sm" padding="md">
          <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
            STAR stories
          </p>
          <div className="mt-3 space-y-2">
            {interviewPack.starStories.map((story: string, idx: number) => (
              <Surface
                key={idx}
                variant="panel"
                radius="sm"
                padding="sm"
                className="text-sm text-foreground"
              >
                {story}
              </Surface>
            ))}
          </div>
        </Surface>

        <Surface variant="solid" radius="sm" padding="md">
          <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
            Likely reviewer questions
          </p>
          <ul className="mt-3 space-y-1.5">
            {interviewPack.likelyReviewerQuestions.map(
              (question: string, idx: number) => (
                <li key={idx} className="text-sm text-foreground">
                  {question}
                </li>
              ),
            )}
          </ul>
        </Surface>
      </div>
    </Surface>
  );
}

function goalVariant(level: GoalReadiness["level"]) {
  if (level === "Strong") {
    return "success";
  }
  if (level === "Medium") {
    return "warning";
  }
  return "destructive";
}

function LaunchSection({
  project,
  proofHref,
  readiness,
  goalReadiness,
  launches,
  campaigns,
  onLaunchCreated,
}: {
  project: Project;
  proofHref: string | null;
  readiness: ReadinessItem[];
  goalReadiness: GoalReadiness[];
  launches: Launch[];
  campaigns: Campaign[];
  onLaunchCreated: (launch: Launch) => void;
}) {
  const [selectedGoal, setSelectedGoal] = useState<LaunchGoal>(
    goalReadiness[0]?.goal ?? "mentor",
  );
  const [creating, setCreating] = useState(false);
  const activeGoal = goalReadiness.find((item) => item.goal === selectedGoal);
  const existingLaunch = launches.find(
    (launch) => launch.projectId === project.id && launch.goal === selectedGoal,
  );
  const launchCampaigns = existingLaunch
    ? campaigns.filter((campaign) => campaign.launchId === existingLaunch.id)
    : [];
  const missing = readiness.filter((item) => item.level === "Missing");
  const strong = readiness.filter((item) => item.level === "Strong");
  const artifactUrl = getShareableHref(proofHref, project);

  const createSelectedLaunch = useCallback(async () => {
    if (!artifactUrl || creating) {
      return;
    }
    setCreating(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const goal = LAUNCH_GOALS.find((item) => item.value === selectedGoal);
      const res = await fetch("/api/builder/launches", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId: project.id,
          goal: selectedGoal,
          status: missing.length === 0 ? "ready" : "draft",
          artifactUrl,
          targetAudience: goal ? [goal.audience] : [],
          readinessSnapshot: {
            score: readinessScore(readiness),
            label: readinessLabel(readinessScore(readiness)),
            strengths: strong.map((item) => item.label),
            gaps: missing.map((item) => item.label),
            nextAction: activeGoal?.nextAction ?? nextBestAction(readiness),
          },
        }),
      });
      if (!res.ok) {
        toast.error("Couldn't create use goal.");
        return;
      }
      const data = (await res.json()) as { launch: Launch };
      onLaunchCreated(data.launch);
      toast.success("Use goal created.");
    } finally {
      setCreating(false);
    }
  }, [
    activeGoal?.nextAction,
    artifactUrl,
    creating,
    missing,
    onLaunchCreated,
    project.id,
    readiness,
    selectedGoal,
    strong,
  ]);

  return (
    <div className="space-y-5">
      <Surface variant="panel" radius="lg" padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Advanced use goals
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Optional: choose where this project is going and track the send
              after the project already has a strong project link.
            </p>
          </div>
          <Button
            type="button"
            leftIcon={<Rocket />}
            disabled={!artifactUrl || Boolean(existingLaunch)}
            isLoading={creating}
            onClick={() => void createSelectedLaunch()}
          >
            {existingLaunch ? "Goal exists" : "Create use goal"}
          </Button>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {goalReadiness.map((item) => {
            const active = item.goal === selectedGoal;
            return (
              <Surface
                as="button"
                key={item.goal}
                type="button"
                onClick={() => setSelectedGoal(item.goal)}
                variant={active ? "accent" : "solid"}
                radius="md"
                padding="md"
                interactive
                className="text-left"
                aria-pressed={active}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-semibold text-foreground">
                    {item.label}
                  </span>
                  <Badge
                    variant={goalVariant(item.level)}
                    size="sm"
                    animated={false}
                    className="rounded-full"
                  >
                    {item.level}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-5 text-foreground-secondary">
                  {item.detail}
                </p>
                <p className="mt-3 text-xs leading-5 text-foreground">
                  {item.nextAction}
                </p>
              </Surface>
            );
          })}
        </div>
      </Surface>

      <Surface variant="panel" radius="lg" padding="lg">
        <h2 className="text-lg font-semibold text-foreground">
          Active use goal
        </h2>
        {existingLaunch ? (
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <Surface variant="solid" radius="sm" padding="md">
              <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
                Goal
              </p>
              <p className="mt-2 text-sm font-semibold text-foreground">
                {LAUNCH_GOALS.find((item) => item.value === existingLaunch.goal)
                  ?.label ?? existingLaunch.goal}
              </p>
            </Surface>
            <Surface variant="solid" radius="sm" padding="md">
              <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
                Status
              </p>
              <p className="mt-2 text-sm font-semibold text-foreground">
                {existingLaunch.status}
              </p>
            </Surface>
            <Surface variant="solid" radius="sm" padding="md">
              <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
                Tracked sends
              </p>
              <p className="mt-2 text-sm font-semibold text-foreground">
                {launchCampaigns.length}
              </p>
            </Surface>
            <Surface variant="solid" radius="sm" padding="md">
              <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
                Next
              </p>
              <Link
                href={projectWorkspaceHref(project)}
                className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary"
              >
                Create tracked send <ArrowUpRight size={14} />
              </Link>
            </Surface>
          </div>
        ) : (
          <p className="mt-3 text-sm text-foreground-secondary">
            No advanced use goal exists yet. Create one only after the project
            is ready to send.
          </p>
        )}
      </Surface>
    </div>
  );
}

function UsePanel({
  href,
  project,
  readiness,
  launches,
  campaigns,
  onProjectUpdated,
  onLaunchCreated,
  onCampaignCreated,
}: {
  href: string | null;
  project: Project;
  readiness: ReadinessItem[];
  launches: Launch[];
  campaigns: Campaign[];
  onProjectUpdated: (project: Project) => void;
  onLaunchCreated: (launch: Launch) => void;
  onCampaignCreated: (campaign: Campaign) => void;
}) {
  const [savingPrivacy, setSavingPrivacy] = useState<ProjectPrivacy | null>(
    null,
  );
  const [creatingVouchLink, setCreatingVouchLink] = useState(false);
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<LaunchGoal>("internship");
  const [channel, setChannel] = useState<CampaignChannel>("direct");
  const [target, setTarget] = useState("first reviewer");
  const shareableHref = getShareableHref(href, project);
  const missingItems = readiness.filter((item) => item.level === "Missing");
  const selectedGoalMeta = launchGoalMeta(selectedGoal);
  const activeLaunch = launches.find(
    (launch) => launch.projectId === project.id && launch.goal === selectedGoal,
  );
  const projectCampaigns = campaigns.filter(
    (campaign) => campaign.projectId === project.id,
  );
  const defaultMessage = projectSendMessage({
    project,
    goal: selectedGoalMeta,
    fullHref: shareableHref,
  });

  const updateVisibility = useCallback(
    async (privacy: ProjectPrivacy) => {
      setSavingPrivacy(privacy);
      try {
        const token = await getIdToken();
        if (!token) {
          toast.error("Sign in required");
          return;
        }
        const res = await fetch(`/api/builder/projects/${project.id}`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ privacy }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(data.error ?? "Couldn't update visibility.");
          return;
        }
        const data = (await res.json()) as { project?: Project };
        if (data.project) {
          onProjectUpdated(data.project);
        }
        toast.success(
          privacy === "private"
            ? "Project is private."
            : privacy === "link"
              ? "Project is link-shareable."
              : "Project is public.",
        );
      } catch {
        toast.error("Couldn't update visibility.");
      } finally {
        setSavingPrivacy(null);
      }
    },
    [onProjectUpdated, project.id],
  );

  const requestVouch = useCallback(async () => {
    setCreatingVouchLink(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/builder/me/vouch-tokens", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId: project.id,
          note: `Witness for ${project.title}: ${projectClaimForWitness(
            project,
          )}`.slice(0, 200),
        }),
      });
      if (!res.ok) {
        toast.error("Couldn't create vouch link.");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (!data.url) {
        toast.error("Couldn't create vouch link.");
        return;
      }
      await navigator.clipboard.writeText(data.url);
      toast.success("Project witness link copied.");
    } catch {
      toast.error("Couldn't create vouch link.");
    } finally {
      setCreatingVouchLink(false);
    }
  }, [project]);

  const createTrackedCampaign = useCallback(async () => {
    if (!shareableHref || creatingCampaign) {
      return;
    }
    setCreatingCampaign(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      let launch = activeLaunch;
      if (!launch) {
        const missing = readiness.filter((item) => item.level === "Missing");
        const strong = readiness.filter((item) => item.level === "Strong");
        const score = readinessScore(readiness);
        const launchRes = await fetch("/api/builder/launches", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            projectId: project.id,
            goal: selectedGoal,
            status: missing.length === 0 ? "ready" : "draft",
            artifactUrl: shareableHref,
            targetAudience: [selectedGoalMeta.audience],
            readinessSnapshot: {
              score,
              label: readinessLabel(score),
              strengths: strong.map((item) => item.label),
              gaps: missing.map((item) => item.label),
              nextAction: nextBestAction(readiness),
            },
          }),
        });
        if (!launchRes.ok) {
          toast.error("Couldn't create use goal.");
          return;
        }
        const launchData = (await launchRes.json()) as { launch: Launch };
        launch = launchData.launch;
        onLaunchCreated(launch);
      }
      const res = await fetch("/api/builder/campaigns", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          launchId: launch.id,
          projectId: project.id,
          channel,
          target,
          artifactUrl: shareableHref,
          message: defaultMessage,
        }),
      });
      if (!res.ok) {
        toast.error("Couldn't create tracked share.");
        return;
      }
      const data = (await res.json()) as { campaign: Campaign };
      onCampaignCreated(data.campaign);
      await navigator.clipboard.writeText(data.campaign.trackingUrl);
      toast.success("Goal-tracked link copied.");
    } finally {
      setCreatingCampaign(false);
    }
  }, [
    activeLaunch,
    channel,
    creatingCampaign,
    defaultMessage,
    onCampaignCreated,
    onLaunchCreated,
    project.id,
    readiness,
    selectedGoal,
    selectedGoalMeta.audience,
    shareableHref,
    target,
  ]);

  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <h2 className="text-lg font-semibold text-foreground">Use/export</h2>
      <p className="mt-1 text-sm text-foreground-secondary">
        Copy the project link, request a vouch, or create a tracked send once
        the project is ready to send.
      </p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {PRIVACY_OPTIONS.map((option) => {
          const active = project.privacy === option.value;
          const saving = savingPrivacy === option.value;
          const Icon = option.icon;
          return (
            <Surface
              as="button"
              key={option.value}
              type="button"
              onClick={() => void updateVisibility(option.value)}
              disabled={savingPrivacy !== null || active}
              variant={active ? "accent" : "solid"}
              radius="sm"
              padding="md"
              interactive={!active}
              className={`text-left disabled:cursor-default disabled:opacity-80 ${
                active
                  ? "ring-1 ring-primary/20"
                  : "hover:border-glass-border-hover"
              }`}
              aria-pressed={active}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Icon size={15} strokeWidth={1.5} />
                {saving ? "Saving..." : option.label}
              </span>
              <span className="mt-1 block text-xs text-foreground-secondary">
                {option.description}
              </span>
            </Surface>
          );
        })}
      </div>

      <SendKit
        className="mt-5"
        audience={selectedGoalMeta.audience}
        strongestLink={
          shareableHref ??
          "Set visibility to link-only or public before sending."
        }
        snippet={defaultMessage}
        privacyWarning={
          shareableHref
            ? missingItems.length > 0
              ? `${missingItems.length} readiness gap${
                  missingItems.length === 1 ? "" : "s"
                } still need repair before a high-stakes send.`
              : undefined
            : "This project is not sendable yet. Set visibility to link-only or public before sharing."
        }
        vouchAsk={`Ask a witness to verify: ${projectClaimForWitness(project)}`}
        signalToWatch={`Watch ${channel} opens and clicks for ${target}.`}
        primaryAction={
          shareableHref ? (
            <Button
              type="button"
              size="sm"
              leftIcon={<Clipboard />}
              onClick={() => {
                void navigator.clipboard.writeText(shareableHref);
                toast.success("Link copied.");
              }}
            >
              Copy link
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              leftIcon={<Link2 />}
              isLoading={savingPrivacy === "link"}
              disabled={savingPrivacy !== null}
              onClick={() => void updateVisibility("link")}
            >
              Set link-only
            </Button>
          )
        }
        secondaryAction={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<MessageSquareText />}
            disabled={creatingVouchLink}
            onClick={() => void requestVouch()}
          >
            {creatingVouchLink ? "Creating..." : "Request vouch"}
          </Button>
        }
      />

      <Surface variant="solid" radius="sm" padding="md" className="mt-5">
        <p className="text-sm text-foreground">
          {project.privacy === "private" || project.privacy === "encrypted"
            ? "Set visibility to link-only or public before sharing."
            : (shareableHref ?? "Set your builder handle before sharing.")}
        </p>
      </Surface>
      <div className="mt-4 flex flex-wrap gap-3">
        {shareableHref && (
          <Button asChild variant="secondary" leftIcon={<Link2 />}>
            <Link href={href ?? "/app/settings"}>Open page</Link>
          </Button>
        )}
        <Button
          variant="secondary"
          leftIcon={<Clipboard />}
          disabled={!shareableHref}
          onClick={() => {
            if (!shareableHref) {
              return;
            }
            void navigator.clipboard.writeText(shareableHref);
            toast.success("Link copied.");
          }}
        >
          Copy link
        </Button>
        <Button
          variant="secondary"
          leftIcon={<FileText />}
          onClick={() => {
            void copyText(
              projectProofMarkdown(project, shareableHref),
              "project.md copied.",
            );
          }}
        >
          Copy project.md
        </Button>
        <Button
          variant="secondary"
          leftIcon={<Download />}
          onClick={() => {
            downloadTextFile(
              projectProofFileName(project),
              projectProofMarkdown(project, shareableHref),
            );
            toast.success("project.md downloaded.");
          }}
        >
          Download project.md
        </Button>
        <Button
          variant="secondary"
          leftIcon={<BookOpen />}
          onClick={() => {
            void copyText(
              projectReadmeSnippet(project, shareableHref),
              "README snippet copied.",
            );
          }}
        >
          Copy README snippet
        </Button>
        <Button
          variant="secondary"
          leftIcon={<MessageSquareText />}
          disabled={creatingVouchLink}
          onClick={() => void requestVouch()}
        >
          {creatingVouchLink ? "Creating..." : "Request vouch"}
        </Button>
      </div>

      <Surface variant="solid" radius="md" padding="md" className="mt-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
              Goal-shaped tracking
            </p>
            <h3 className="mt-1 text-sm font-semibold text-foreground">
              Track this project toward one concrete outcome.
            </h3>
          </div>
          <Badge variant="info" size="sm" animated={false}>
            {activeLaunch ? "Goal exists" : "Goal will be created"}
          </Badge>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {LAUNCH_GOALS.map((goal) => {
            const active = selectedGoal === goal.value;
            return (
              <button
                key={goal.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedGoal(goal.value)}
                className={`rounded-input border px-3 py-2 text-left transition-colors ${
                  active
                    ? "border-primary/40 bg-primary/10 text-foreground"
                    : "border-glass-border bg-surface-elevated text-foreground-secondary hover:border-glass-border-hover hover:text-foreground"
                }`}
              >
                <span className="block text-sm font-semibold">
                  {goal.label}
                </span>
                <span className="mt-0.5 block text-[11px] uppercase tracking-[0.08em]">
                  {goal.audience}
                </span>
              </button>
            );
          })}
        </div>
      </Surface>

      <Surface variant="solid" radius="md" padding="md" className="mt-6">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[170px] flex-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
              Channel
            </span>
            <select
              value={channel}
              onChange={(event) =>
                setChannel(event.target.value as CampaignChannel)
              }
              className="mt-2 h-10 w-full rounded-input border border-glass-border bg-background px-3 text-sm text-foreground"
            >
              {CAMPAIGN_CHANNELS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <WorkspaceInput label="Target" value={target} onChange={setTarget} />
          <Button
            type="button"
            leftIcon={<Send />}
            disabled={!shareableHref || creatingCampaign}
            isLoading={creatingCampaign}
            onClick={() => void createTrackedCampaign()}
          >
            {activeLaunch ? "Create tracked link" : "Create goal + link"}
          </Button>
        </div>
        {!activeLaunch && (
          <p className="mt-3 text-xs text-foreground-secondary">
            Buffalo will create the {selectedGoalMeta.label.toLowerCase()} use
            goal first, then copy a tracked link so opens and clicks attach to
            that outcome.
          </p>
        )}
      </Surface>

      <div className="mt-6 space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
          Use history
        </p>
        {projectCampaigns.length > 0 ? (
          projectCampaigns.slice(0, 5).map((campaign) => (
            <Surface
              key={campaign.id}
              variant="solid"
              radius="sm"
              padding="md"
              className="grid gap-3 md:grid-cols-[1fr_120px_120px]"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  {campaign.target}
                </p>
                <p className="mt-1 truncate font-mono text-xs text-foreground-secondary">
                  {campaign.trackingUrl}
                </p>
              </div>
              <p className="text-sm text-foreground-secondary">
                {campaign.channel}
              </p>
              <p className="text-sm text-foreground-secondary">
                {campaign.opens} open{campaign.opens === 1 ? "" : "s"} /{" "}
                {campaign.clicks} click{campaign.clicks === 1 ? "" : "s"}
              </p>
            </Surface>
          ))
        ) : (
          <p className="text-sm text-foreground-secondary">
            No tracked sends yet.
          </p>
        )}
      </div>
    </Surface>
  );
}

function SettingsSection({
  project,
  responseEvents,
  projectUpdates,
}: {
  project: Project;
  responseEvents: ResponseEvent[];
  projectUpdates: ProjectUpdate[];
}) {
  const projectResponses = responseEvents.filter(
    (event) => event.projectId === project.id,
  );
  const updates = projectUpdates.filter(
    (update) => update.projectId === project.id,
  );
  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <h2 className="text-lg font-semibold text-foreground">
        Project settings
      </h2>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <Surface variant="solid" radius="sm" padding="md">
          <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
            Visibility
          </p>
          <p className="mt-2 text-sm text-foreground">{project.privacy}</p>
        </Surface>
        <Surface variant="solid" radius="sm" padding="md">
          <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
            Project ID
          </p>
          <p className="mt-2 truncate font-mono text-sm text-foreground">
            {project.id}
          </p>
        </Surface>
        <Surface variant="solid" radius="sm" padding="md">
          <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
            Use signals
          </p>
          <p className="mt-2 text-sm text-foreground">
            {projectResponses.length}
          </p>
        </Surface>
        <Surface variant="solid" radius="sm" padding="md">
          <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
            Updates
          </p>
          <p className="mt-2 text-sm text-foreground">{updates.length}</p>
        </Surface>
      </div>
    </Surface>
  );
}

function SectionBody({
  section,
  project,
  proofStatements,
  readiness,
  goalReadiness,
  projectEntries,
  projectMilestones,
  launches,
  campaigns,
  responseEvents,
  projectUpdates,
  assets,
  interviewPack,
  proofHref,
  onProjectUpdated,
  onLaunchCreated,
  onCampaignCreated,
}: {
  section: SectionKey;
  project: Project;
  proofStatements: string[];
  readiness: ReadinessItem[];
  goalReadiness: GoalReadiness[];
  projectEntries: ReturnType<typeof entriesForProject>;
  projectMilestones: ReturnType<typeof milestonesForProject>;
  launches: Launch[];
  campaigns: Campaign[];
  responseEvents: ResponseEvent[];
  projectUpdates: ProjectUpdate[];
  assets: ReturnType<typeof deriveApplicationAssets>;
  interviewPack: InterviewDefensePack;
  proofHref: string | null;
  onProjectUpdated: (project: Project) => void;
  onLaunchCreated: (launch: Launch) => void;
  onCampaignCreated: (campaign: Campaign) => void;
}) {
  if (section === "overview") {
    return (
      <OverviewSection project={project} onProjectUpdated={onProjectUpdated} />
    );
  }
  if (section === "proof") {
    return (
      <ProofStatementsEditor
        project={project}
        proofStatements={proofStatements}
        entries={projectEntries}
        milestones={projectMilestones}
        readiness={readiness}
      />
    );
  }
  if (section === "milestones") {
    return <MilestonesSection milestones={projectMilestones} />;
  }
  if (section === "github") {
    return <EvidenceBindings project={project} entries={projectEntries} />;
  }
  if (section === "readiness") {
    return <ReadinessPanel project={project} items={readiness} />;
  }
  if (section === "launch") {
    return (
      <LaunchSection
        project={project}
        proofHref={proofHref}
        readiness={readiness}
        goalReadiness={goalReadiness}
        launches={launches}
        campaigns={campaigns}
        onLaunchCreated={onLaunchCreated}
      />
    );
  }
  if (section === "distribution") {
    return (
      <UsePanel
        href={proofHref}
        project={project}
        readiness={readiness}
        launches={launches}
        campaigns={campaigns}
        onProjectUpdated={onProjectUpdated}
        onLaunchCreated={onLaunchCreated}
        onCampaignCreated={onCampaignCreated}
      />
    );
  }
  if (section === "application-kit") {
    return <ApplicationKitSection assets={assets} readiness={readiness} />;
  }
  if (section === "interview") {
    return <InterviewSection interviewPack={interviewPack} />;
  }
  return (
    <SettingsSection
      project={project}
      responseEvents={responseEvents}
      projectUpdates={projectUpdates}
    />
  );
}

export function ProjectWorkspaceLoading() {
  return (
    <PageShell contentClassName="max-w-[1320px] pb-28">
      <div className="mb-5 h-8 w-24 animate-pulse rounded-control bg-glass-fill" />
      <Surface variant="raised" radius="lg" padding="md" className="mb-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-3">
            <div className="flex gap-2">
              <Skeleton variant="text" className="h-7 w-24 rounded-full" />
              <Skeleton variant="text" className="h-7 w-32 rounded-full" />
            </div>
            <Skeleton variant="text" className="h-4 w-64 max-w-full" />
            <Skeleton variant="text" className="h-3 w-96 max-w-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton variant="text" className="h-8 w-20 rounded-input" />
            <Skeleton variant="text" className="h-8 w-24 rounded-input" />
            <Skeleton variant="text" className="h-8 w-16 rounded-input" />
          </div>
        </div>
      </Surface>

      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Surface variant="raised" radius="xl" padding="lg">
          <div className="space-y-4">
            <Skeleton variant="text" className="h-6 w-32 rounded-full" />
            <Skeleton variant="text" className="h-8 w-2/3 max-w-full" />
            <Skeleton variant="text" className="h-4 w-full max-w-[720px]" />
            <Skeleton variant="text" className="h-4 w-4/5 max-w-[640px]" />
            <div className="grid gap-3 pt-2 md:grid-cols-3">
              <Skeleton variant="row" />
              <Skeleton variant="row" />
              <Skeleton variant="row" />
            </div>
          </div>
        </Surface>
        <Surface variant="panel" radius="xl" padding="lg">
          <div className="space-y-4">
            <Skeleton variant="text" className="h-5 w-32" />
            <div className="grid grid-cols-2 gap-2">
              <Skeleton variant="card" className="h-20 rounded-panel" />
              <Skeleton variant="card" className="h-20 rounded-panel" />
              <Skeleton variant="card" className="h-20 rounded-panel" />
              <Skeleton variant="card" className="h-20 rounded-panel" />
            </div>
            <Skeleton variant="row" />
            <Skeleton variant="row" />
          </div>
        </Surface>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Surface
          variant="panel"
          radius="lg"
          padding="sm"
          className="lg:col-span-2"
        >
          <div className="grid gap-1 sm:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton
                key={item}
                variant="text"
                className="h-11 rounded-input"
              />
            ))}
          </div>
        </Surface>
        <Surface variant="panel" radius="lg" padding="lg">
          <div className="space-y-3">
            <Skeleton variant="text" className="h-6 w-40" />
            <Skeleton variant="card" className="h-28 rounded-panel" />
            <Skeleton variant="row" />
            <Skeleton variant="row" />
          </div>
        </Surface>
      </div>
    </PageShell>
  );
}

function ProjectUnavailableState({ onRetry }: { onRetry: () => void }) {
  return (
    <PageShell contentClassName="max-w-[760px]">
      <Surface variant="raised" radius="xl" padding="xl">
        <FileQuestion className="text-foreground-secondary" />
        <h1 className="mt-4 text-xl font-semibold text-foreground">
          Project unavailable
        </h1>
        <p className="mt-2 text-sm leading-6 text-foreground-secondary">
          This project could not be loaded. It may have been deleted, moved, or
          unavailable in the current session.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="secondary">
            <Link href="/app">Back to Now</Link>
          </Button>
          <Button onClick={onRetry}>Retry</Button>
        </div>
      </Surface>
    </PageShell>
  );
}

export function ProjectWorkspace({
  projectId,
  section,
}: {
  projectId: string;
  section: string;
}) {
  const {
    viewState,
    builder,
    projects,
    setProjects,
    launches,
    setLaunches,
    campaigns,
    setCampaigns,
    responseEvents,
    projectUpdates,
    milestones,
    vouches,
    workEntries,
    fetchData,
  } = useAppData();
  const [activeSection, setActiveSection] = useState<SectionKey>(
    normalizeSection(section),
  );
  const project = projects.find((item) => item.id === projectId);
  const [savingPrivacy, setSavingPrivacy] = useState<ProjectPrivacy | null>(
    null,
  );

  const handleProjectUpdated = useCallback(
    (updated: Project) => {
      setProjects((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
    [setProjects],
  );

  useEffect(() => {
    setActiveSection(normalizeSection(section));
  }, [section]);

  const handleLaunchCreated = useCallback(
    (launch: Launch) => {
      setLaunches((prev) => [launch, ...prev]);
    },
    [setLaunches],
  );

  const handleCampaignCreated = useCallback(
    (campaign: Campaign) => {
      setCampaigns((prev) => [campaign, ...prev]);
    },
    [setCampaigns],
  );

  const updateVisibility = useCallback(
    async (privacy: ProjectPrivacy) => {
      if (!project || privacy === project.privacy) {
        return;
      }
      setSavingPrivacy(privacy);
      try {
        const token = await getIdToken();
        if (!token) {
          toast.error("Sign in required");
          return;
        }
        const res = await fetch(`/api/builder/projects/${project.id}`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ privacy }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(data.error ?? "Couldn't update visibility.");
          return;
        }
        const data = (await res.json()) as { project?: Project };
        if (data.project) {
          handleProjectUpdated(data.project);
        }
        toast.success(
          privacy === "private"
            ? "Project is private."
            : privacy === "link"
              ? "Project is link-only."
              : "Project is public.",
        );
      } catch {
        toast.error("Couldn't update visibility.");
      } finally {
        setSavingPrivacy(null);
      }
    },
    [handleProjectUpdated, project],
  );

  const derived = useMemo(() => {
    if (!builder || !project) {
      return null;
    }
    const projectEntries = entriesForProject(workEntries, project.id);
    const projectMilestones = milestonesForProject(milestones, project.id);
    const projectVouches = vouchesForProject(vouches, project.id);
    const proofStatements = deriveProofStatements({
      project,
      milestones: projectMilestones,
      entries: projectEntries,
      vouches: projectVouches,
    });
    const readiness = deriveReadiness({
      project,
      milestones: projectMilestones,
      entries: projectEntries,
      vouches: projectVouches,
    });
    const goalReadiness = deriveGoalReadiness({
      project,
      readiness,
      milestones: projectMilestones,
      entries: projectEntries,
      vouches: projectVouches,
    });
    const score = readinessScore(readiness);
    const missingItems = readiness.filter((item) => item.level === "Missing");
    const strongItems = readiness.filter((item) => item.level === "Strong");
    const assets = deriveApplicationAssets({
      builder,
      project,
      proofStatements,
    });
    const interviewPack = deriveInterviewDefensePack({
      project,
      milestones: projectMilestones,
      entries: projectEntries,
      vouches: projectVouches,
      proofStatements,
    });
    return {
      projectEntries,
      projectMilestones,
      projectVouches,
      proofStatements,
      readiness,
      goalReadiness,
      score,
      label: readinessLabel(score),
      missingItems,
      strongItems,
      assets,
      interviewPack,
      action: nextBestAction(readiness),
      proofHref: proofPageHref(builder.handle, project),
    };
  }, [builder, project, milestones, vouches, workEntries]);

  if (viewState === "loading") {
    return <ProjectWorkspaceLoading />;
  }

  if (!builder || !project || !derived) {
    return <ProjectUnavailableState onRetry={() => void fetchData()} />;
  }

  const evidenceNodeCount =
    derived.projectEntries.length +
    derived.projectMilestones.length +
    derived.projectVouches.length +
    Number(Boolean(project.projectUrl)) +
    Number(Boolean(project.githubRepoUrl)) +
    (project.evidenceBindings?.customUrls?.length ?? 0);
  const mediumItemCount = derived.readiness.filter(
    (item) => item.level === "Medium",
  ).length;
  const projectVisibility =
    project.privacy === "public"
      ? "public"
      : project.privacy === "link"
        ? "link-only"
        : "private";
  const projectReadiness =
    project.privacy === "private" || project.privacy === "encrypted"
      ? "private-risk"
      : derived.score >= 86
        ? "ready"
        : "needs-proof";
  const strongestArtifact =
    project.projectUrl ?? project.githubRepoUrl ?? derived.proofHref;
  const strongestArtifactLabel = project.projectUrl
    ? "Live artifact"
    : project.githubRepoUrl
      ? "Repository"
      : derived.proofHref
        ? "Public project page"
        : "Add a live artifact or repo";
  const projectClaim =
    derived.proofStatements[0] ??
    project.currentAsk ??
    project.description ??
    "Add a clear claim so reviewers know what this project proves.";

  return (
    <PageShell contentClassName="max-w-[1320px] pb-28">
      <Button
        asChild
        variant="link"
        size="sm"
        className="mb-5 text-foreground-secondary hover:text-foreground"
      >
        <Link href="/app">Now</Link>
      </Button>
      <ProjectTopBar
        project={project}
        proofHref={derived.proofHref}
        readinessScoreValue={derived.score}
        readinessLabelText={derived.label}
        missingCount={derived.missingItems.length}
        savingPrivacy={savingPrivacy}
        onPrivacyChange={(privacy) => void updateVisibility(privacy)}
      />

      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <ProjectClaimHeader
          title={project.title}
          claim={projectClaim}
          owner={builder.name || builder.handle}
          visibility={projectVisibility}
          readiness={projectReadiness}
          evidenceCount={evidenceNodeCount}
          updatedAt={`Updated ${dateText(project.lastActiveAt)}`}
          strongestArtifact={
            strongestArtifact ? (
              <Link
                href={strongestArtifact}
                className="inline-flex items-center gap-1 font-medium text-foreground"
              >
                {strongestArtifactLabel}
                <ArrowUpRight size={13} strokeWidth={1.7} />
              </Link>
            ) : (
              strongestArtifactLabel
            )
          }
          primaryAction={
            <Button asChild size="sm" leftIcon={<Link2 />}>
              <Link href={projectWorkspaceHref(project)}>Use project</Link>
            </Button>
          }
          secondaryAction={
            derived.proofHref &&
            project.privacy !== "private" &&
            project.privacy !== "encrypted" ? (
              <Button
                asChild
                variant="secondary"
                size="sm"
                leftIcon={<ArrowUpRight />}
              >
                <Link href={derived.proofHref}>Preview</Link>
              </Button>
            ) : undefined
          }
        />
        <EvidenceRail
          evidenceCount={evidenceNodeCount}
          verifiedCount={derived.strongItems.length}
          privateCount={
            project.privacy === "private" || project.privacy === "encrypted"
              ? evidenceNodeCount
              : 0
          }
          missingCount={derived.missingItems.length}
          weakCount={mediumItemCount}
          freshness={dateText(project.lastActiveAt)}
          sourceHealth={
            project.privacy === "private" || project.privacy === "encrypted"
              ? "private"
              : derived.missingItems.length > 0
                ? "missing"
                : "fresh"
          }
          nextAction={
            <Button
              type="button"
              onClick={() =>
                setActiveSection(
                  derived.missingItems.length > 0
                    ? "readiness"
                    : "distribution",
                )
              }
              className="mt-4 w-full"
              size="sm"
              variant={
                derived.missingItems.length > 0 ? "primary" : "secondary"
              }
            >
              {derived.missingItems.length > 0
                ? "Repair evidence"
                : "Review send kit"}
            </Button>
          }
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Surface
          variant="panel"
          radius="lg"
          padding="sm"
          className="lg:col-span-2"
        >
          <nav
            className="grid gap-1 sm:grid-cols-4"
            aria-label="Project workshop modes"
          >
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = item.key === activeSection;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveSection(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-input px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-foreground text-background shadow-sm"
                      : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground"
                  }`}
                >
                  <Icon size={15} strokeWidth={1.5} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </Surface>

        <SectionBody
          section={activeSection}
          project={project}
          proofStatements={derived.proofStatements}
          readiness={derived.readiness}
          goalReadiness={derived.goalReadiness}
          projectEntries={derived.projectEntries}
          projectMilestones={derived.projectMilestones}
          launches={launches}
          campaigns={campaigns}
          responseEvents={responseEvents}
          projectUpdates={projectUpdates}
          assets={derived.assets}
          interviewPack={derived.interviewPack}
          proofHref={derived.proofHref}
          onProjectUpdated={handleProjectUpdated}
          onLaunchCreated={handleLaunchCreated}
          onCampaignCreated={handleCampaignCreated}
        />

        <Surface
          variant="panel"
          radius="lg"
          padding="lg"
          className="h-fit lg:sticky lg:top-28"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
                Buffalo Assistant
              </p>
              <h2 className="mt-3 text-base font-semibold text-foreground">
                Next best action
              </h2>
            </div>
            <Rocket size={18} strokeWidth={1.5} className="text-primary" />
          </div>

          <Surface variant="accent" radius="md" padding="md" className="mt-4">
            <p className="text-sm font-medium leading-5 text-foreground">
              {derived.action}
            </p>
            <p className="mt-2 text-xs leading-5 text-foreground-secondary">
              The assistant keeps the artifact moving toward a credible page
              someone can inspect, use, and validate.
            </p>
          </Surface>
          <Surface variant="solid" radius="md" padding="md" className="mt-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
                  Publish state
                </p>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  {visibilityLabel(project)}
                </p>
              </div>
              <Badge
                variant={visibilityBadgeVariant(project)}
                size="sm"
                animated={false}
                className="rounded-full"
              >
                {project.privacy === "public"
                  ? "Live"
                  : project.privacy === "link"
                    ? "Link"
                    : "Locked"}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-5 text-foreground-secondary">
              {visibilityDescription(project)}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-1">
              {PRIVACY_OPTIONS.map((option) => {
                const active = project.privacy === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={savingPrivacy !== null || active}
                    onClick={() => void updateVisibility(option.value)}
                    className={`rounded-control px-2 py-1.5 text-[11px] font-medium transition-colors disabled:cursor-default ${
                      active
                        ? "bg-foreground text-background"
                        : "bg-glass-fill text-foreground-secondary hover:text-foreground disabled:opacity-60"
                    }`}
                  >
                    {savingPrivacy === option.value ? "Saving" : option.label}
                  </button>
                );
              })}
            </div>
          </Surface>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Surface variant="solid" radius="sm" padding="sm">
              <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
                Strong
              </p>
              <p className="mt-1 text-xl font-semibold text-foreground">
                {derived.strongItems.length}
              </p>
            </Surface>
            <Surface variant="solid" radius="sm" padding="sm">
              <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
                Missing
              </p>
              <p className="mt-1 text-xl font-semibold text-foreground">
                {derived.missingItems.length}
              </p>
            </Surface>
          </div>
          <div className="mt-5 space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
                Missing evidence
              </p>
              <div className="mt-2 space-y-2">
                {(derived.missingItems.length > 0
                  ? derived.missingItems
                  : derived.readiness.filter((item) => item.level === "Medium")
                )
                  .slice(0, 3)
                  .map((item) => (
                    <Surface
                      key={item.label}
                      variant="solid"
                      radius="sm"
                      padding="sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-foreground">
                          {item.label}
                        </span>
                        <Badge
                          variant={readinessVariant(item.level)}
                          size="sm"
                          animated={false}
                          className="rounded-full"
                        >
                          {item.level}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-foreground-secondary">
                        {item.nextAction}
                      </p>
                    </Surface>
                  ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
                Strongest signals
              </p>
              <div className="mt-2 space-y-2">
                {derived.strongItems.length > 0 ? (
                  derived.strongItems.slice(0, 3).map((item) => (
                    <Surface
                      key={item.label}
                      variant="solid"
                      radius="sm"
                      padding="sm"
                      className="flex items-center gap-2"
                    >
                      <CheckCircle2
                        size={14}
                        strokeWidth={1.5}
                        className="text-success"
                      />
                      <span className="text-xs text-foreground-secondary">
                        {item.label}
                      </span>
                    </Surface>
                  ))
                ) : (
                  <p className="text-xs leading-5 text-foreground-secondary">
                    Add one inspectable artifact to create your first strong
                    signal.
                  </p>
                )}
              </div>
            </div>
          </div>
          {derived.proofHref && (
            <Button
              asChild
              variant="secondary"
              size="sm"
              className="mt-5 w-full"
              leftIcon={<ArrowUpRight />}
            >
              <Link href={derived.proofHref}>Preview public page</Link>
            </Button>
          )}
          <Surface variant="solid" radius="sm" padding="md" className="mt-5">
            <Code2 size={16} className="text-primary" />
            <p className="mt-2 text-sm text-foreground">Project graph</p>
            <p className="mt-1 text-xs text-foreground-secondary">
              Builder - Project - Milestones - Evidence - Skills - Outcomes
            </p>
          </Surface>
        </Surface>
      </div>
      <div className="fixed inset-x-0 bottom-4 z-40 px-4 md:left-24">
        <button
          type="button"
          onClick={() =>
            setActiveSection(
              derived.missingItems.length > 0 ? "readiness" : "distribution",
            )
          }
          className="mx-auto flex min-h-[58px] max-w-[760px] items-center gap-3 rounded-shell border border-glass-border-strong bg-background/90 px-4 py-3 shadow-2xl backdrop-blur-xl transition-colors hover:border-foreground/20"
        >
          <span className="min-w-0 flex-1 text-[14px] text-foreground-secondary">
            Add evidence, paste an update, or ask Buffalo to improve this
            project.
          </span>
          <span className="hidden shrink-0 text-[13px] font-medium text-foreground sm:inline">
            {derived.missingItems.length > 0
              ? "Improve project"
              : "Use project"}
          </span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
            <Send size={16} strokeWidth={1.8} />
          </span>
        </button>
      </div>
    </PageShell>
  );
}
