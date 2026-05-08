"use client";

import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Clipboard,
  Code2,
  Copy,
  Download,
  Eye,
  FileQuestion,
  Gauge,
  Github,
  Layers3,
  Link2,
  MessageSquareText,
  Milestone as MilestoneIcon,
  Radio,
  Rocket,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useDashboardData } from "../hooks/useDashboardData";

import {
  deriveApplicationAssets,
  deriveInterviewDefensePack,
  deriveProofStatements,
  deriveReadiness,
  entriesForProject,
  milestonesForProject,
  nextBestAction,
  vouchesForProject,
  type InterviewDefensePack,
  type ReadinessItem,
} from "./proof-model";

import {
  Badge,
  Button,
  Input,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
  Textarea,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import type { Project, ProjectPrivacy } from "@/types/accelerator";

type SectionKey =
  | "overview"
  | "proof"
  | "milestones"
  | "github"
  | "readiness"
  | "application-kit"
  | "interview"
  | "share"
  | "settings";

const SECTIONS: Array<{
  key: SectionKey;
  label: string;
  icon: typeof Clipboard;
  group: "Create" | "Strengthen" | "Use";
}> = [
  { key: "overview", label: "Overview", icon: Clipboard, group: "Create" },
  { key: "proof", label: "Proof", icon: ShieldCheck, group: "Strengthen" },
  {
    key: "milestones",
    label: "Milestones",
    icon: MilestoneIcon,
    group: "Strengthen",
  },
  { key: "github", label: "GitHub", icon: Github, group: "Strengthen" },
  {
    key: "readiness",
    label: "Readiness",
    icon: CheckCircle2,
    group: "Strengthen",
  },
  {
    key: "application-kit",
    label: "Application kit",
    icon: BriefcaseBusiness,
    group: "Use",
  },
  {
    key: "interview",
    label: "Interview",
    icon: MessageSquareText,
    group: "Use",
  },
  { key: "share", label: "Share", icon: Share2, group: "Use" },
  { key: "settings", label: "Settings", icon: Radio, group: "Use" },
];

const SECTION_GROUPS: Array<(typeof SECTIONS)[number]["group"]> = [
  "Create",
  "Strengthen",
  "Use",
];

const VALID_SECTIONS = new Set(SECTIONS.map((section) => section.key));

function normalizeSection(section: string): SectionKey {
  return VALID_SECTIONS.has(section as SectionKey)
    ? (section as SectionKey)
    : "overview";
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
    return "green";
  }
  if (level === "Medium") {
    return "amber";
  }
  return "red";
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
    return "Application-ready";
  }
  if (score >= 68) {
    return "Ready";
  }
  if (score >= 42) {
    return "Developing";
  }
  return "Weak";
}

function readinessBadgeVariant(score: number) {
  if (score >= 86) {
    return "green";
  }
  if (score >= 68) {
    return "blue";
  }
  if (score >= 42) {
    return "amber";
  }
  return "red";
}

function visibilityLabel(project: Project) {
  if (project.privacy === "public") {
    return "Public";
  }
  if (project.privacy === "link") {
    return "Link-ready";
  }
  return "Private";
}

function proofPageHref(handle: string | undefined, project: Project) {
  if (!handle) {
    return null;
  }
  const path = `/b/${handle}/${project.id}`;
  if (project.privacy === "link" && project.shareToken) {
    return `${path}?token=${encodeURIComponent(project.shareToken)}`;
  }
  return path;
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
          className="mt-2 rounded-[12px] text-sm"
        />
      ) : (
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="mt-2 rounded-[12px] text-sm"
        />
      )}
    </label>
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
    primarySkills: (project.primarySkills ?? []).join(", "),
  });
  const [saving, setSaving] = useState(false);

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
          Concrete facts recruiters and cohort organizers inherit everywhere
          else — keep URLs and asks specific.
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

function ProofSection({
  project,
  proofStatements,
  entries,
}: {
  project: Project;
  proofStatements: string[];
  entries: ReturnType<typeof entriesForProject>;
}) {
  const evidence = [
    project.projectUrl && { label: "Live demo", value: project.projectUrl },
    project.githubRepoUrl && {
      label: "GitHub repo",
      value: project.githubRepoUrl,
    },
    project.metricLabel &&
      project.metricValue && {
        label: project.metricLabel,
        value: project.metricValue,
      },
    ...entries.slice(0, 6).map((entry) => ({
      label: entry.source.replaceAll("_", " "),
      value: entry.title,
    })),
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  return (
    <div className="space-y-5">
      <Surface variant="panel" radius="lg" padding="lg">
        <h2 className="text-lg font-semibold text-foreground">
          What this proves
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
      <Surface variant="panel" radius="lg" padding="lg">
        <h2 className="text-lg font-semibold text-foreground">
          Evidence strip
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {evidence.length > 0 ? (
            evidence.map((item) => (
              <Surface
                key={`${item.label}-${item.value}`}
                variant="solid"
                radius="sm"
                padding="md"
              >
                <p className="text-[11px] uppercase tracking-[0.08em] text-foreground-secondary">
                  {item.label}
                </p>
                <p className="mt-1 truncate text-sm text-foreground">
                  {item.value}
                </p>
              </Surface>
            ))
          ) : (
            <p className="text-sm text-foreground-secondary">
              Add a demo, repo, metric, screenshot, milestone, or work entry.
            </p>
          )}
        </div>
      </Surface>
    </div>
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
            Add milestones from the dashboard log or from GitHub drafts.
          </p>
        )}
      </div>
    </Surface>
  );
}

function GitHubSection({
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
        Repo activity becomes human-readable proof before it appears publicly.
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
            Add a GitHub URL on Overview to activate repo proof.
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

function ReadinessSection({ items }: { items: ReadinessItem[] }) {
  const blockerCount = items.filter((item) => item.level === "Missing").length;
  const mediumCount = items.filter((item) => item.level === "Medium").length;
  const sendReadiness =
    blockerCount > 0 ? "Missing proof" : mediumCount > 0 ? "Medium" : "Strong";

  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Proof readiness
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Send readiness: {sendReadiness}.{" "}
            {blockerCount > 0
              ? `${blockerCount} blocker${blockerCount === 1 ? "" : "s"} before sending.`
              : "No blockers before sending."}
          </p>
        </div>
        <Badge
          variant={
            blockerCount > 0 ? "red" : mediumCount > 0 ? "amber" : "green"
          }
          size="md"
          animated={false}
          className="rounded-full font-semibold"
        >
          {sendReadiness}
        </Badge>
      </div>
      <div className="mt-5 space-y-3">
        {items.map((item) => (
          <Surface
            key={item.label}
            variant="solid"
            radius="sm"
            padding="md"
            className="grid gap-3 md:grid-cols-[140px_minmax(0,1fr)]"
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
              <p className="mt-1 text-sm text-foreground">{item.nextAction}</p>
            </div>
          </Surface>
        ))}
      </div>
    </Surface>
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
        className="mt-2 min-h-[92px] resize-none rounded-[10px] border-transparent bg-transparent px-0 py-1 text-sm focus:bg-glass-fill"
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
      ["Resume bullet", assets.resumeBullet],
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
            h1 { font-size: 24px; margin-bottom: 32px; }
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

function ShareSection({
  href,
  project,
  onProjectUpdated,
}: {
  href: string | null;
  project: Project;
  onProjectUpdated: (project: Project) => void;
}) {
  const [savingPrivacy, setSavingPrivacy] = useState<ProjectPrivacy | null>(
    null,
  );
  const [creatingVouchLink, setCreatingVouchLink] = useState(false);
  const fullHref =
    href && typeof window !== "undefined"
      ? `${window.location.origin}${href}`
      : href;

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
          note: `Project vouch for ${project.title}`,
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
      toast.success("Project vouch link copied.");
    } catch {
      toast.error("Couldn't create vouch link.");
    } finally {
      setCreatingVouchLink(false);
    }
  }, [project.id, project.title]);

  return (
    <Surface variant="panel" radius="lg" padding="lg">
      <h2 className="text-lg font-semibold text-foreground">Share</h2>
      <p className="mt-1 text-sm text-foreground-secondary">
        Use this link anywhere credibility matters.
      </p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {(
          [
            {
              value: "private",
              label: "Private",
              description: "Only you can use this workspace.",
            },
            {
              value: "link",
              label: "Link-only",
              description: "Anyone with the URL can review it.",
            },
            {
              value: "public",
              label: "Public",
              description: "Visible from your public page.",
            },
          ] satisfies Array<{
            value: ProjectPrivacy;
            label: string;
            description: string;
          }>
        ).map((option) => {
          const active = project.privacy === option.value;
          const saving = savingPrivacy === option.value;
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
              <span className="block text-sm font-semibold text-foreground">
                {saving ? "Saving..." : option.label}
              </span>
              <span className="mt-1 block text-xs text-foreground-secondary">
                {option.description}
              </span>
            </Surface>
          );
        })}
      </div>
      <Surface variant="solid" radius="sm" padding="md" className="mt-5">
        <p className="text-sm text-foreground">
          {project.privacy === "private" || project.privacy === "encrypted"
            ? "Set visibility to link-only or public before sharing."
            : (fullHref ?? "Set your builder handle before sharing.")}
        </p>
      </Surface>
      <div className="mt-4 flex flex-wrap gap-3">
        {href &&
          project.privacy !== "private" &&
          project.privacy !== "encrypted" && (
            <Button asChild variant="secondary" leftIcon={<Link2 />}>
              <Link href={href}>Open page</Link>
            </Button>
          )}
        <Button
          variant="secondary"
          leftIcon={<Clipboard />}
          disabled={
            !fullHref ||
            project.privacy === "private" ||
            project.privacy === "encrypted"
          }
          onClick={() => {
            if (
              !fullHref ||
              project.privacy === "private" ||
              project.privacy === "encrypted"
            ) {
              return;
            }
            void navigator.clipboard.writeText(fullHref);
            toast.success("Link copied.");
          }}
        >
          Copy link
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
      <p className="mt-4 text-xs text-foreground-secondary">
        Link-only and public projects render at the public URL. Private projects
        stay in your workspace.
      </p>
    </Surface>
  );
}

function SettingsSection({ project }: { project: Project }) {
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
      </div>
    </Surface>
  );
}

function SectionBody({
  section,
  project,
  proofStatements,
  readiness,
  projectEntries,
  projectMilestones,
  assets,
  interviewPack,
  proofHref,
  onProjectUpdated,
}: {
  section: SectionKey;
  project: Project;
  proofStatements: string[];
  readiness: ReadinessItem[];
  projectEntries: ReturnType<typeof entriesForProject>;
  projectMilestones: ReturnType<typeof milestonesForProject>;
  assets: ReturnType<typeof deriveApplicationAssets>;
  interviewPack: InterviewDefensePack;
  proofHref: string | null;
  onProjectUpdated: (project: Project) => void;
}) {
  if (section === "overview") {
    return (
      <OverviewSection project={project} onProjectUpdated={onProjectUpdated} />
    );
  }
  if (section === "proof") {
    return (
      <ProofSection
        project={project}
        proofStatements={proofStatements}
        entries={projectEntries}
      />
    );
  }
  if (section === "milestones") {
    return <MilestonesSection milestones={projectMilestones} />;
  }
  if (section === "github") {
    return <GitHubSection project={project} entries={projectEntries} />;
  }
  if (section === "readiness") {
    return <ReadinessSection items={readiness} />;
  }
  if (section === "application-kit") {
    return <ApplicationKitSection assets={assets} readiness={readiness} />;
  }
  if (section === "interview") {
    return <InterviewSection interviewPack={interviewPack} />;
  }
  if (section === "share") {
    return (
      <ShareSection
        href={proofHref}
        project={project}
        onProjectUpdated={onProjectUpdated}
      />
    );
  }
  return <SettingsSection project={project} />;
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
    milestones,
    vouches,
    workEntries,
    fetchData,
  } = useDashboardData();
  const activeSection = normalizeSection(section);
  const project = projects.find((item) => item.id === projectId);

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
    return (
      <PageShell contentClassName="max-w-[1280px]">
        <Skeleton variant="card" className="h-[520px] max-w-[1180px]" />
      </PageShell>
    );
  }

  if (!builder || !project || !derived) {
    return (
      <PageShell contentClassName="max-w-[1280px]">
        <Surface variant="raised" radius="lg" padding="xl" className="max-w-xl">
          <FileQuestion className="text-foreground-secondary" />
          <h1 className="mt-4 text-xl font-semibold text-foreground">
            Project unavailable
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary">
            This project could not be loaded. It may have been deleted or you
            may need to refresh your session.
          </p>
          <Button className="mt-5" onClick={() => void fetchData()}>
            Retry
          </Button>
        </Surface>
      </PageShell>
    );
  }

  return (
    <PageShell contentClassName="max-w-[1280px]">
      <Button
        asChild
        variant="link"
        size="sm"
        className="mb-5 text-foreground-secondary hover:text-foreground"
      >
        <Link href="/app/projects">Projects</Link>
      </Button>
      <PageHeader
        eyebrow="Project workspace"
        title={project.title}
        description={`${project.stage || "Draft"} - Updated ${dateText(
          project.lastActiveAt,
        )}`}
        actions={
          <>
            {derived.proofHref && (
              <Button asChild variant="secondary" leftIcon={<ArrowUpRight />}>
                <Link href={derived.proofHref}>Preview</Link>
              </Button>
            )}
            <Button asChild leftIcon={<Share2 />}>
              <Link href={`/app/projects/${project.id}/share`}>Share</Link>
            </Button>
          </>
        }
      />

      <Surface variant="raised" radius="xl" padding="xl" className="mb-5">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={readinessBadgeVariant(derived.score)}
                size="md"
                animated={false}
                className="rounded-full"
              >
                {derived.label}
              </Badge>
              <Badge
                variant={
                  project.privacy === "public"
                    ? "green"
                    : project.privacy === "link"
                      ? "blue"
                      : "secondary"
                }
                size="md"
                animated={false}
                className="rounded-full"
              >
                {visibilityLabel(project)}
              </Badge>
            </div>
            <h2 className="mt-4 max-w-[720px] text-[22px] font-semibold tracking-normal text-foreground">
              A living proof record, not a project form.
            </h2>
            <p className="mt-2 max-w-[720px] text-[14px] leading-6 text-foreground-secondary">
              Every section should make this project more inspectable,
              defensible, and useful outside Buffalo.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {derived.proofHref && (
                <Button asChild variant="secondary" leftIcon={<ArrowUpRight />}>
                  <Link href={derived.proofHref}>Preview artifact</Link>
                </Button>
              )}
              <Button asChild leftIcon={<Share2 />}>
                <Link href={`/app/projects/${project.id}/share`}>
                  Share proof
                </Link>
              </Button>
              <Button asChild variant="secondary" leftIcon={<Activity />}>
                <Link href="/app/log">Capture evidence</Link>
              </Button>
            </div>
          </div>

          <Surface variant="solid" radius="lg" padding="lg">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
                  Proof readiness
                </p>
                <div className="mt-3 flex items-end gap-2">
                  <span className="text-[52px] font-semibold leading-none text-foreground">
                    {derived.score}
                  </span>
                  <span className="pb-1 text-sm text-foreground-secondary">
                    /100
                  </span>
                </div>
              </div>
              <Gauge size={22} strokeWidth={1.5} className="text-primary" />
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-glass-fill-elevated">
              <div
                className="h-full rounded-full bg-foreground transition-all duration-700"
                style={{ width: `${derived.score}%` }}
              />
            </div>
            <p className="mt-4 text-[13px] leading-5 text-foreground-secondary">
              {derived.action}
            </p>
          </Surface>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-4">
          <Surface variant="panel" radius="md" padding="md">
            <Eye size={16} className="text-foreground-secondary" />
            <p className="mt-3 text-[22px] font-semibold text-foreground">
              {visibilityLabel(project)}
            </p>
            <p className="text-xs text-foreground-secondary">Publish state</p>
          </Surface>
          <Surface variant="panel" radius="md" padding="md">
            <Layers3 size={16} className="text-foreground-secondary" />
            <p className="mt-3 text-[22px] font-semibold text-foreground">
              {derived.projectEntries.length +
                derived.projectMilestones.length +
                derived.projectVouches.length}
            </p>
            <p className="text-xs text-foreground-secondary">Evidence nodes</p>
          </Surface>
          <Surface variant="panel" radius="md" padding="md">
            <Sparkles size={16} className="text-foreground-secondary" />
            <p className="mt-3 text-[22px] font-semibold text-foreground">
              {derived.strongItems.length}
            </p>
            <p className="text-xs text-foreground-secondary">Strong signals</p>
          </Surface>
          <Surface variant="panel" radius="md" padding="md">
            <BarChart3 size={16} className="text-foreground-secondary" />
            <p className="mt-3 text-[22px] font-semibold text-foreground">
              {derived.missingItems.length}
            </p>
            <p className="text-xs text-foreground-secondary">Proof gaps</p>
          </Surface>
        </div>
      </Surface>

      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)_320px]">
        <Surface
          variant="glass"
          radius="lg"
          padding="sm"
          className="h-fit lg:sticky lg:top-24"
        >
          <nav className="space-y-4" aria-label="Project sections">
            {SECTION_GROUPS.map((group) => (
              <div key={group} className="space-y-1">
                <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                  {group}
                </p>
                {SECTIONS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = item.key === activeSection;
                  return (
                    <Link
                      key={item.key}
                      href={`/app/projects/${project.id}/${item.key}`}
                      className={`flex items-center gap-2 rounded-[12px] px-3 py-2 text-sm transition-colors ${
                        active
                          ? "bg-primary/15 text-foreground ring-1 ring-primary/20"
                          : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground"
                      }`}
                    >
                      <Icon size={15} strokeWidth={1.5} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </Surface>

        <SectionBody
          section={activeSection}
          project={project}
          proofStatements={derived.proofStatements}
          readiness={derived.readiness}
          projectEntries={derived.projectEntries}
          projectMilestones={derived.projectMilestones}
          assets={derived.assets}
          interviewPack={derived.interviewPack}
          proofHref={derived.proofHref}
          onProjectUpdated={(updated) =>
            setProjects((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item)),
            )
          }
        />

        <Surface
          variant="glass"
          radius="lg"
          padding="lg"
          className="h-fit lg:sticky lg:top-8"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
                Proof inspector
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
              Buffalo should always push the proof object toward something more
              inspectable or more useful.
            </p>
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
                Missing proof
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
            <p className="mt-2 text-sm text-foreground">Proof graph</p>
            <p className="mt-1 text-xs text-foreground-secondary">
              Builder - Project - Milestones - Evidence - Skills - Outcomes
            </p>
          </Surface>
        </Surface>
      </div>
    </PageShell>
  );
}
