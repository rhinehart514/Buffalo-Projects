"use client";

import {
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Clipboard,
  Code2,
  Copy,
  Download,
  FileQuestion,
  Github,
  Link2,
  MessageSquareText,
  Milestone as MilestoneIcon,
  Radio,
  Save,
  Share2,
  ShieldCheck,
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

import { Button, GlassCard, Skeleton } from "@/components/ui-next";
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

function readinessTone(level: ReadinessItem["level"]) {
  if (level === "Strong") {
    return "text-emerald-300 bg-emerald-400/10 border-emerald-300/15";
  }
  if (level === "Medium") {
    return "text-amber-300 bg-amber-400/10 border-amber-300/15";
  }
  return "text-[#E85D5D] bg-[#E85D5D]/10 border-[#E85D5D]/15";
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
  const className =
    "mt-2 w-full rounded-[12px] border border-[#FFFFFF10] bg-[#FFFFFF06] px-3 py-2 text-sm text-[#EAEDF3] outline-none transition-colors placeholder:text-[#5C6078] focus:border-[#3B82F6]/40";
  return (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5C6078]">
        {label}
      </span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={5}
          className={className}
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={className}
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
    <GlassCard className="space-y-5" animated={false}>
      <div>
        <h2 className="text-lg font-semibold text-[#EAEDF3]">Basic truth</h2>
        <p className="mt-1 text-sm text-[#8B8FA5]">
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
    </GlassCard>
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
      <GlassCard animated={false}>
        <h2 className="text-lg font-semibold text-[#EAEDF3]">
          What this proves
        </h2>
        <div className="mt-4 space-y-3">
          {proofStatements.map((statement) => (
            <div
              key={statement}
              className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4 text-sm text-[#EAEDF3]"
            >
              {statement}
            </div>
          ))}
        </div>
      </GlassCard>
      <GlassCard animated={false}>
        <h2 className="text-lg font-semibold text-[#EAEDF3]">Evidence strip</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {evidence.length > 0 ? (
            evidence.map((item) => (
              <div
                key={`${item.label}-${item.value}`}
                className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4"
              >
                <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C6078]">
                  {item.label}
                </p>
                <p className="mt-1 truncate text-sm text-[#EAEDF3]">
                  {item.value}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-[#8B8FA5]">
              Add a demo, repo, metric, screenshot, milestone, or work entry.
            </p>
          )}
        </div>
      </GlassCard>
    </div>
  );
}

function MilestonesSection({
  milestones,
}: {
  milestones: ReturnType<typeof milestonesForProject>;
}) {
  return (
    <GlassCard animated={false}>
      <h2 className="text-lg font-semibold text-[#EAEDF3]">
        Milestone timeline
      </h2>
      <div className="mt-5 space-y-3">
        {milestones.length > 0 ? (
          milestones.map((milestone) => (
            <div
              key={milestone.id}
              className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4"
            >
              <p className="text-sm font-semibold text-[#EAEDF3]">
                {milestone.shipped}
              </p>
              <p className="mt-2 text-sm text-[#8B8FA5]">
                Learned: {milestone.learned || "No learning note yet."}
              </p>
              <p className="mt-1 text-sm text-[#8B8FA5]">
                Next: {milestone.next || "No next step yet."}
              </p>
              <p className="mt-3 text-xs text-[#5C6078]">
                {dateText(milestone.createdAt)}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-[#8B8FA5]">
            Add milestones from the dashboard log or from GitHub drafts.
          </p>
        )}
      </div>
    </GlassCard>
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
    <GlassCard animated={false}>
      <h2 className="text-lg font-semibold text-[#EAEDF3]">
        GitHub translator
      </h2>
      <p className="mt-1 text-sm text-[#8B8FA5]">
        Repo activity becomes human-readable proof before it appears publicly.
      </p>
      <div className="mt-5 space-y-3">
        {project.githubRepoUrl ? (
          <a
            href={project.githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-[12px] border border-[#FFFFFF10] bg-[#FFFFFF05] px-4 py-2 text-sm text-[#EAEDF3]"
          >
            <Github size={16} />
            {project.githubRepoUrl}
            <ArrowUpRight size={14} />
          </a>
        ) : (
          <p className="text-sm text-[#8B8FA5]">
            Add a GitHub URL on Overview to activate repo proof.
          </p>
        )}
        {githubEntries.map((entry) => (
          <div
            key={entry.id}
            className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4"
          >
            <p className="text-sm text-[#EAEDF3]">{entry.title}</p>
            {entry.annotation && (
              <p className="mt-1 text-sm text-[#8B8FA5]">{entry.annotation}</p>
            )}
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function ReadinessSection({ items }: { items: ReadinessItem[] }) {
  return (
    <GlassCard animated={false}>
      <h2 className="text-lg font-semibold text-[#EAEDF3]">Proof readiness</h2>
      <div className="mt-5 space-y-3">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex gap-4 rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4"
          >
            <span
              className={`h-fit rounded-full border px-2.5 py-1 text-xs font-semibold ${readinessTone(
                item.level,
              )}`}
            >
              {item.level}
            </span>
            <div>
              <p className="text-sm font-semibold text-[#EAEDF3]">
                {item.label}
              </p>
              <p className="mt-1 text-sm text-[#8B8FA5]">{item.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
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
    <div className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C6078]">
          {label}
        </p>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-xs text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF08] hover:text-[#EAEDF3]"
          aria-label={`Copy ${label}`}
        >
          {copied ? (
            <>
              <Check size={12} strokeWidth={1.5} />
              Copied
            </>
          ) : (
            <>
              <Copy size={12} strokeWidth={1.5} />
              Copy
            </>
          )}
        </button>
      </div>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={3}
        className="mt-2 w-full resize-none rounded-[8px] border border-transparent bg-transparent px-0 py-1 text-sm text-[#EAEDF3] outline-none transition-colors placeholder:text-[#5C6078] focus:border-[#FFFFFF10] focus:bg-[#FFFFFF03]"
      />
    </div>
  );
}

function ApplicationKitSection({
  assets,
}: {
  assets: ReturnType<typeof deriveApplicationAssets>;
}) {
  const printRef = useRef<HTMLDivElement>(null);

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
              color: #1a1a1a;
              line-height: 1.6;
            }
            h1 { font-size: 24px; margin-bottom: 32px; }
            .section { margin-bottom: 24px; page-break-inside: avoid; }
            .label {
              font-size: 11px;
              text-transform: uppercase;
              letter-spacing: 0.08em;
              color: #666;
              margin-bottom: 8px;
            }
            .content {
              font-size: 14px;
              background: #f5f5f5;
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
    <GlassCard animated={false}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#EAEDF3]">
            Application kit
          </h2>
          <p className="mt-1 text-sm text-[#8B8FA5]">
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
    </GlassCard>
  );
}

function InterviewCard({ label, content }: { label: string; content: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C6078]">
          {label}
        </p>
        <button
          type="button"
          className="text-[#5C6078] transition-colors hover:text-[#8B8FA5]"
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
        </button>
      </div>
      <p className="mt-2 text-sm text-[#EAEDF3]">{content}</p>
    </div>
  );
}

function InterviewSection({
  interviewPack,
}: {
  interviewPack: InterviewDefensePack;
}) {
  return (
    <GlassCard animated={false}>
      <h2 className="text-lg font-semibold text-[#EAEDF3]">
        Interview defense pack
      </h2>
      <p className="mt-1 text-sm text-[#8B8FA5]">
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

        <div className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C6078]">
            STAR stories
          </p>
          <div className="mt-3 space-y-2">
            {interviewPack.starStories.map((story: string, idx: number) => (
              <div
                key={idx}
                className="rounded-[10px] bg-[#FFFFFF05] px-3 py-2 text-sm text-[#EAEDF3]"
              >
                {story}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C6078]">
            Likely reviewer questions
          </p>
          <ul className="mt-3 space-y-1.5">
            {interviewPack.likelyReviewerQuestions.map(
              (question: string, idx: number) => (
                <li key={idx} className="text-sm text-[#EAEDF3]">
                  {question}
                </li>
              ),
            )}
          </ul>
        </div>
      </div>
    </GlassCard>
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
    <GlassCard animated={false}>
      <h2 className="text-lg font-semibold text-[#EAEDF3]">Share</h2>
      <p className="mt-1 text-sm text-[#8B8FA5]">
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
              description: "Visible from your public proof page.",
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
            <button
              key={option.value}
              type="button"
              onClick={() => void updateVisibility(option.value)}
              disabled={savingPrivacy !== null || active}
              className={`rounded-[14px] border p-4 text-left transition-colors ${
                active
                  ? "border-[#3B82F6]/30 bg-[#3B82F6]/10"
                  : "border-[#FFFFFF10] bg-[#FFFFFF05] hover:bg-[#FFFFFF08]"
              } disabled:cursor-default disabled:opacity-80`}
              aria-pressed={active}
            >
              <span className="block text-sm font-semibold text-[#EAEDF3]">
                {saving ? "Saving..." : option.label}
              </span>
              <span className="mt-1 block text-xs text-[#8B8FA5]">
                {option.description}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-5 rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
        <p className="text-sm text-[#EAEDF3]">
          {project.privacy === "private" || project.privacy === "encrypted"
            ? "Set visibility to link-only or public before sharing."
            : (fullHref ?? "Set your builder handle before sharing.")}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {href &&
          project.privacy !== "private" &&
          project.privacy !== "encrypted" && (
            <Button asChild variant="secondary" leftIcon={<Link2 />}>
              <Link href={href}>Open proof page</Link>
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
      <p className="mt-4 text-xs text-[#5C6078]">
        Link-only and public projects render at the proof URL. Private projects
        stay in your workspace.
      </p>
    </GlassCard>
  );
}

function SettingsSection({ project }: { project: Project }) {
  return (
    <GlassCard animated={false}>
      <h2 className="text-lg font-semibold text-[#EAEDF3]">Project settings</h2>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <div className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C6078]">
            Visibility
          </p>
          <p className="mt-2 text-sm text-[#EAEDF3]">{project.privacy}</p>
        </div>
        <div className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#5C6078]">
            Project ID
          </p>
          <p className="mt-2 truncate font-mono text-sm text-[#EAEDF3]">
            {project.id}
          </p>
        </div>
      </div>
    </GlassCard>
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
    return <ApplicationKitSection assets={assets} />;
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
      assets,
      interviewPack,
      action: nextBestAction(readiness),
      proofHref: proofPageHref(builder.handle, project),
    };
  }, [builder, project, milestones, vouches, workEntries]);

  if (viewState === "loading") {
    return (
      <div className="px-4 py-8 sm:px-8 md:pl-24">
        <Skeleton variant="card" className="h-[520px] max-w-[1180px]" />
      </div>
    );
  }

  if (!builder || !project || !derived) {
    return (
      <div className="px-4 py-20 sm:px-8 md:pl-24">
        <GlassCard className="max-w-xl" animated={false}>
          <FileQuestion className="text-[#5C6078]" />
          <h1 className="mt-4 text-xl font-semibold text-[#EAEDF3]">
            Project unavailable
          </h1>
          <p className="mt-2 text-sm text-[#8B8FA5]">
            This project could not be loaded. It may have been deleted or you
            may need to refresh your session.
          </p>
          <Button className="mt-5" onClick={() => void fetchData()}>
            Retry
          </Button>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 text-[#EAEDF3] sm:px-8 md:pl-24">
      <div className="mx-auto max-w-[1280px]">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5C6078]">
              Project workspace
            </p>
            <Link
              href="/app/projects"
              className="mt-2 inline-flex text-xs text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
            >
              Projects
            </Link>
            <h1 className="mt-2 text-[28px] font-bold leading-tight">
              {project.title}
            </h1>
            <p className="mt-1 text-sm text-[#8B8FA5]">
              {project.stage || "Draft"} · Updated{" "}
              {dateText(project.lastActiveAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {derived.proofHref && (
              <Button asChild variant="secondary" leftIcon={<ArrowUpRight />}>
                <Link href={derived.proofHref}>Preview</Link>
              </Button>
            )}
            <Button asChild leftIcon={<Share2 />}>
              <Link href={`/app/projects/${project.id}/share`}>Share</Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)_320px]">
          <GlassCard animated={false} className="h-fit p-2 lg:sticky lg:top-24">
            <nav className="space-y-4" aria-label="Project sections">
              {SECTION_GROUPS.map((group) => (
                <div key={group} className="space-y-1">
                  <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5C6078]">
                    {group}
                  </p>
                  {SECTIONS.filter((item) => item.group === group).map(
                    (item) => {
                      const Icon = item.icon;
                      const active = item.key === activeSection;
                      return (
                        <Link
                          key={item.key}
                          href={`/app/projects/${project.id}/${item.key}`}
                          className={`flex items-center gap-2 rounded-[12px] px-3 py-2 text-sm transition-colors ${
                            active
                              ? "bg-[#3B82F6]/15 text-[#EAEDF3] ring-1 ring-[#3B82F6]/20"
                              : "text-[#8B8FA5] hover:bg-[#FFFFFF08] hover:text-[#EAEDF3]"
                          }`}
                        >
                          <Icon size={15} strokeWidth={1.5} />
                          {item.label}
                        </Link>
                      );
                    },
                  )}
                </div>
              ))}
            </nav>
          </GlassCard>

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

          <GlassCard animated={false} className="h-fit lg:sticky lg:top-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5C6078]">
              Proof inspector
            </p>
            <h2 className="mt-3 text-base font-semibold text-[#EAEDF3]">
              Next best action
            </h2>
            <p className="mt-2 text-sm text-[#8B8FA5]">{derived.action}</p>
            <div className="mt-5 space-y-2">
              {derived.readiness.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 rounded-[12px] bg-[#FFFFFF05] px-3 py-2"
                >
                  <span className="text-xs text-[#8B8FA5]">{item.label}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${readinessTone(
                      item.level,
                    )}`}
                  >
                    {item.level}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] p-4">
              <Code2 size={16} className="text-[#3B82F6]" />
              <p className="mt-2 text-sm text-[#EAEDF3]">Proof graph</p>
              <p className="mt-1 text-xs text-[#8B8FA5]">
                Builder → Project → Milestones → Evidence → Skills → Outcomes
              </p>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
