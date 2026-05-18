"use client";

import { getAuth } from "firebase/auth";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  BriefcaseBusiness,
  CheckCircle2,
  Clipboard,
  Code2,
  ExternalLink,
  Eye,
  FilePlus,
  GitBranch,
  Palette,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { GitHubImportPicker } from "../../components/GitHubImportPicker";

import {
  Badge,
  Button,
  Input,
  PageHeader,
  PageShell,
  Surface,
  Textarea,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import {
  getProjectTemplate,
  getProjectTemplateByCategory,
  PROJECT_TEMPLATES,
  type ProjectTemplate,
  type ProjectTemplateId,
} from "@/lib/projectTemplates";
import { storage } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import type { LaunchGoal, Project } from "@/types/accelerator";

type Path = "github" | "manual";
type ProjectVisibility = "private" | "link" | "public";
type CreatedProjectResult = {
  projects: Project[];
  visibility: ProjectVisibility;
  source: Path;
  goal: LaunchGoal;
};
type CreateGoalOption = {
  value: LaunchGoal;
  label: string;
  audience: string;
  description: string;
  currentAsk: string;
  proofPlaceholder: string;
  descriptionPlaceholder: string;
  afterCreateAction: string;
};

const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const CREATE_GOALS = [
  {
    value: "internship",
    label: "Internship",
    audience: "Recruiter",
    description: "Show skills with artifacts a reviewer can inspect quickly.",
    currentAsk: "Review this project for internship fit.",
    proofPlaceholder:
      "Example: I shipped a working feature, handled tradeoffs, and can explain the implementation.",
    descriptionPlaceholder:
      "What problem did this solve, who was it for, and what can a recruiter inspect first?",
    afterCreateAction:
      "Tighten the project claim, set link-only visibility, then send the project with one role-specific sentence.",
  },
  {
    value: "mentor",
    label: "Mentor review",
    audience: "Advisor",
    description: "Ask for a specific density gap instead of broad feedback.",
    currentAsk:
      "Tell me the one density gap to fix before I send this externally.",
    proofPlaceholder:
      "Example: I turned rough work into a reviewable artifact and need help finding the weakest density gap.",
    descriptionPlaceholder:
      "What did you build, what is unfinished, and what should a mentor review?",
    afterCreateAction:
      "Open the density report, fix the highest-priority gap, then ask one mentor for targeted feedback.",
  },
  {
    value: "users",
    label: "User testing",
    audience: "Tester",
    description: "Lead with the live artifact and capture useful signal.",
    currentAsk:
      "Try the live artifact and tell me what feels unclear or useful.",
    proofPlaceholder:
      "Example: I built a testable workflow and can learn from first-user feedback.",
    descriptionPlaceholder:
      "What can someone try, what should they inspect, and what feedback do you need?",
    afterCreateAction:
      "Add the live URL, create a link-only project, and watch whether testers click into the artifact.",
  },
  {
    value: "collaborators",
    label: "Collaborators",
    audience: "Builder",
    description: "Show what exists and the concrete help you want next.",
    currentAsk:
      "Review the project and tell me if you want to collaborate on the next build step.",
    proofPlaceholder:
      "Example: I already built the foundation and know the next contribution that would accelerate it.",
    descriptionPlaceholder:
      "What exists today, what is missing, and where could a collaborator help?",
    afterCreateAction:
      "Add the current ask, request one witness, then send the project to a specific collaborator role.",
  },
  {
    value: "demo_day",
    label: "Demo day",
    audience: "Judge",
    description: "Make the demo inspectable before and after the room sees it.",
    currentAsk:
      "Inspect the project page behind the demo and tell me what evidence is strongest.",
    proofPlaceholder:
      "Example: I can demo the product and show the repo, decisions, evidence, and next ask behind it.",
    descriptionPlaceholder:
      "What will you demo, what should judges inspect, and what changed because of the work?",
    afterCreateAction:
      "Attach the demo, add team/witness evidence, then share the project before or after the presentation.",
  },
] satisfies CreateGoalOption[];

function getCreateGoal(goal: LaunchGoal): CreateGoalOption {
  return (
    CREATE_GOALS.find((option) => option.value === goal) ?? CREATE_GOALS[0]!
  );
}

const TEMPLATE_ICONS = {
  software: Code2,
  design: Palette,
  research: BookOpen,
  "ai-workflow": Bot,
  business: BriefcaseBusiness,
  community: Users,
} satisfies Record<ProjectTemplateId, typeof Code2>;

function TemplateChoice({
  value,
  onChange,
}: {
  value: ProjectTemplateId;
  onChange: (value: ProjectTemplateId) => void;
}) {
  return (
    <Surface variant="panel" radius="lg" padding="md" className="mx-auto mb-6">
      <div className="flex flex-col gap-1 px-1 pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
            Project type
          </p>
          <h2 className="mt-1 text-[16px] font-semibold text-foreground">
            Start with the evidence this project needs.
          </h2>
        </div>
        <p className="max-w-[380px] text-[12px] leading-relaxed text-foreground-secondary">
          Each starter changes the fields, examples, and density gaps without
          forcing every student into a software-shaped page.
        </p>
      </div>
      <div className="divide-y divide-divider overflow-hidden rounded-panel border border-divider bg-background md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
        {PROJECT_TEMPLATES.map((template) => {
          const active = template.id === value;
          const Icon = TEMPLATE_ICONS[template.id];
          return (
            <button
              key={template.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(template.id)}
              className={`min-h-[96px] px-3 py-3 text-left transition-colors ${
                active
                  ? "bg-primary-subtle text-foreground"
                  : "text-foreground-secondary hover:bg-surface-elevated hover:text-foreground"
              }`}
            >
              <span className="flex items-center gap-2 text-[13px] font-semibold">
                <Icon size={15} strokeWidth={1.5} />
                {template.shortLabel}
              </span>
              <span className="mt-2 block text-[12px] leading-5">
                {template.description}
              </span>
            </button>
          );
        })}
      </div>
    </Surface>
  );
}

export default function NewProjectPage() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    user,
    loading: authLoading,
    builderHandle,
    setBuilderHandle,
  } = useAuthStore();
  const [hasGithub, setHasGithub] = useState<boolean | null>(null);
  const [path, setPath] = useState<Path>("manual");
  const [importVisibility, setImportVisibility] =
    useState<ProjectVisibility>("link");
  const [selectedGoal, setSelectedGoal] = useState<LaunchGoal>("internship");
  const [selectedTemplateId, setSelectedTemplateId] =
    useState<ProjectTemplateId>("software");
  const [createdResult, setCreatedResult] =
    useState<CreatedProjectResult | null>(null);
  const activeGoal = getCreateGoal(selectedGoal);
  const activeTemplate = getProjectTemplate(selectedTemplateId);

  // Default path: github if connected, else manual. Override via ?manual=1.
  useEffect(() => {
    if (authLoading || !user) {
      return;
    }
    void (async () => {
      const token = await getIdToken();
      if (!token) {
        setHasGithub(false);
        return;
      }
      const res = await fetch("/api/builder", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          builder: { githubUsername?: string; handle?: string } | null;
        };
        if (data.builder?.handle) {
          setBuilderHandle(data.builder.handle);
        }
        const connected = !!data.builder?.githubUsername;
        setHasGithub(connected);
        if (params.get("manual") === "1") {
          setPath("manual");
        } else if (connected) {
          setPath("github");
        }
      } else {
        setHasGithub(false);
      }
    })();
  }, [user, authLoading, params, setBuilderHandle]);

  const applyImportedVisibility = useCallback(
    async (
      projects: Project[],
      visibility: ProjectVisibility,
      goal: LaunchGoal,
      template: ProjectTemplate,
    ) => {
      if (projects.length === 0) {
        return projects;
      }
      const token = await getIdToken();
      if (!token) {
        toast.error("Imported as drafts. Sign in again to finish setup.");
        return projects;
      }
      const goalConfig = getCreateGoal(goal);
      const updatedProjects = await Promise.all(
        projects.map(async (project) => {
          const res = await fetch(`/api/builder/projects/${project.id}`, {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              currentAsk: goalConfig.currentAsk,
              privacy: visibility,
              category: template.category,
              builderRole: template.defaultRole,
              primarySkills: template.skillExamples.slice(0, 4),
            }),
          });
          if (!res.ok) {
            return project;
          }
          const data = (await res.json().catch(() => ({}))) as {
            project?: Project;
          };
          return (
            data.project ?? {
              ...project,
              currentAsk: goalConfig.currentAsk,
              privacy: visibility,
              category: template.category,
              builderRole: template.defaultRole,
              primarySkills: template.skillExamples.slice(0, 4),
            }
          );
        }),
      );
      return updatedProjects;
    },
    [],
  );

  const updateCreatedProjectVisibility = useCallback(
    async (project: Project, privacy: ProjectVisibility) => {
      const token = await getIdToken();
      if (!token) {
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
        toast.error("Couldn't update project visibility.");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        project?: Project;
      };
      const published = data.project ?? {
        ...project,
        privacy,
      };
      setCreatedResult((prev) =>
        prev
          ? {
              ...prev,
              visibility: privacy,
              projects: prev.projects.map((item) =>
                item.id === project.id ? published : item,
              ),
            }
          : prev,
      );
      toast.success(
        privacy === "link"
          ? "Link-only project link created."
          : privacy === "public"
            ? "Project published."
            : "Project saved as private.",
      );
    },
    [],
  );

  if (createdResult) {
    return (
      <PageShell contentClassName="max-w-[1100px]">
        <Button
          variant="link"
          size="sm"
          className="mb-6 text-foreground-secondary hover:text-foreground"
          onClick={() => setCreatedResult(null)}
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          Add another project
        </Button>
        <CreatedProjectLaunch
          projects={createdResult.projects}
          source={createdResult.source}
          selectedGoal={createdResult.goal}
          builderHandle={builderHandle}
          onSetVisibility={(project, privacy) =>
            void updateCreatedProjectVisibility(project, privacy)
          }
        />
      </PageShell>
    );
  }

  return (
    <PageShell contentClassName="max-w-[1100px]">
      <Button
        asChild
        variant="link"
        size="sm"
        className="mb-6 text-foreground-secondary hover:text-foreground"
      >
        <Link href="/app/projects">
          <ArrowLeft size={16} strokeWidth={1.5} />
          Back to Projects
        </Link>
      </Button>

      <PageHeader
        eyebrow="Create project"
        title="Where is this project going?"
        description="Pick the destination first, then import or describe one project. Buffalo turns it into a dense project page with evidence, publish state, and a next send action."
      />

      <TemplateChoice
        value={selectedTemplateId}
        onChange={setSelectedTemplateId}
      />
      <GoalChoice value={selectedGoal} onChange={setSelectedGoal} />

      <div className="mx-auto mb-6 grid max-w-[640px] grid-cols-1 gap-3 sm:grid-cols-2">
        <PathTile
          active={path === "github"}
          icon={<GitBranch size={24} strokeWidth={1.5} />}
          title="Import from GitHub"
          description="Turn an existing repo into project page people can inspect."
          onClick={() => setPath("github")}
        />
        <PathTile
          active={path === "manual"}
          icon={<FilePlus size={24} strokeWidth={1.5} />}
          title="Create manually"
          description="Describe the project and attach one evidence item."
          onClick={() => setPath("manual")}
        />
      </div>

      <div className="mx-auto max-w-[980px]">
        {path === "github" ? (
          hasGithub === null ? (
            <Surface
              variant="panel"
              radius="lg"
              className="h-[200px] animate-pulse"
            />
          ) : hasGithub ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
              <div className="space-y-4">
                <VisibilityChoice
                  value={importVisibility}
                  onChange={setImportVisibility}
                />
                <GitHubImportPicker
                  onClose={() => router.push("/app/projects")}
                  onImported={(projects) => {
                    void (async () => {
                      if (projects.length === 0) {
                        router.push("/app/projects");
                        return;
                      }
                      const finalized = await applyImportedVisibility(
                        projects,
                        importVisibility,
                        selectedGoal,
                        activeTemplate,
                      );
                      setCreatedResult({
                        projects: finalized,
                        visibility: importVisibility,
                        source: "github",
                        goal: selectedGoal,
                      });
                    })();
                  }}
                />
              </div>
              <div className="space-y-4">
                <ProjectPagePreview
                  title="Imported repo"
                  description="Select a repo and Buffalo will turn its README, repo URL, and language signal into project page."
                  repoUrl="github.com/you/repo"
                  liveUrl=""
                  coverImageUrl=""
                  proofClaim="Generated from GitHub evidence."
                  supportingLinks={[]}
                  visibility={importVisibility}
                  goal={activeGoal}
                  projectTemplate={activeTemplate}
                />
                <ProofActionPanel
                  goal={activeGoal}
                  action={
                    importVisibility === "public"
                      ? activeGoal.afterCreateAction
                      : importVisibility === "link"
                        ? activeGoal.afterCreateAction
                        : "Save the repo as a draft, fix the biggest density gap, then share when the claim is specific."
                  }
                />
              </div>
            </div>
          ) : (
            <Surface
              variant="accent"
              radius="lg"
              padding="xl"
              className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h3 className="font-[family-name:var(--font-geist)] text-[16px] font-semibold text-foreground">
                  Connect GitHub to attach evidence
                </h3>
                <p className="mt-1 text-[13px] text-foreground-secondary">
                  Connect once and your repos can become inspectable project
                  pages.
                </p>
              </div>
              <Button asChild size="lg" className="shrink-0">
                <Link href="/app/settings">Connect</Link>
              </Button>
            </Surface>
          )
        ) : (
          <ManualCreateForm
            selectedGoal={selectedGoal}
            projectTemplate={activeTemplate}
            onCreated={(project, visibility) => {
              setCreatedResult({
                projects: [project],
                visibility,
                source: "manual",
                goal: selectedGoal,
              });
            }}
          />
        )}
      </div>
    </PageShell>
  );
}

function GoalChoice({
  value,
  onChange,
}: {
  value: LaunchGoal;
  onChange: (value: LaunchGoal) => void;
}) {
  return (
    <Surface variant="panel" radius="lg" padding="md" className="mx-auto mb-6">
      <div className="flex flex-col gap-1 px-1 pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
            Project destination
          </p>
          <h2 className="mt-1 text-[16px] font-semibold text-foreground">
            Start with the person who needs to believe it.
          </h2>
        </div>
        <p className="max-w-[360px] text-[12px] leading-relaxed text-foreground-secondary">
          Buffalo will use this to shape the project ask, project claim, and
          first send action.
        </p>
      </div>
      <div className="divide-y divide-divider overflow-hidden rounded-panel border border-divider bg-background md:grid md:grid-cols-5 md:divide-x md:divide-y-0">
        {CREATE_GOALS.map((goal) => {
          const active = goal.value === value;
          return (
            <button
              key={goal.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(goal.value)}
              className={`min-h-[78px] px-3 py-3 text-left transition-colors ${
                active
                  ? "bg-primary-subtle text-foreground"
                  : "text-foreground-secondary hover:bg-surface-elevated hover:text-foreground"
              }`}
            >
              <span className="block text-[13px] font-semibold">
                {goal.label}
              </span>
              <span className="mt-1 block text-[11px] uppercase tracking-[0.08em]">
                {goal.audience}
              </span>
            </button>
          );
        })}
      </div>
    </Surface>
  );
}

function VisibilityChoice({
  value,
  onChange,
}: {
  value: ProjectVisibility;
  onChange: (value: ProjectVisibility) => void;
}) {
  return (
    <Surface
      variant="solid"
      radius="md"
      padding="none"
      className="grid grid-cols-1 gap-2 p-1 sm:grid-cols-3"
    >
      <button
        type="button"
        aria-pressed={value === "private"}
        onClick={() => onChange("private")}
        className={`rounded-input px-3 py-2 text-left text-[12px] transition-colors ${
          value === "private"
            ? "bg-foreground text-background shadow-sm"
            : "text-foreground-secondary hover:text-foreground"
        }`}
      >
        <span className="flex items-center gap-1.5 font-semibold">
          <ShieldCheck size={14} strokeWidth={1.5} />
          Private
        </span>
        <span className="mt-0.5 block leading-snug">
          Draft until you choose to share.
        </span>
      </button>
      <button
        type="button"
        aria-pressed={value === "link"}
        onClick={() => onChange("link")}
        className={`rounded-input px-3 py-2 text-left text-[12px] transition-colors ${
          value === "link"
            ? "bg-foreground text-background shadow-sm"
            : "text-foreground-secondary hover:text-foreground"
        }`}
      >
        <span className="flex items-center gap-1.5 font-semibold">
          <ExternalLink size={14} strokeWidth={1.5} />
          Link-only
        </span>
        <span className="mt-0.5 block leading-snug">
          Shareable with the exact URL.
        </span>
      </button>
      <button
        type="button"
        aria-pressed={value === "public"}
        onClick={() => onChange("public")}
        className={`rounded-input px-3 py-2 text-left text-[12px] transition-colors ${
          value === "public"
            ? "bg-foreground text-background shadow-sm"
            : "text-foreground-secondary hover:text-foreground"
        }`}
      >
        <span className="flex items-center gap-1.5 font-semibold">
          <Eye size={14} strokeWidth={1.5} />
          Public
        </span>
        <span className="mt-0.5 block leading-snug">
          Listed from your profile.
        </span>
      </button>
    </Surface>
  );
}

function PathTile({
  active,
  icon,
  title,
  description,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <Surface
      as="button"
      variant={active ? "accent" : "panel"}
      radius="lg"
      padding="lg"
      interactive={!active}
      onClick={onClick}
      className={
        active ? "text-left" : "text-left opacity-70 hover:opacity-100"
      }
    >
      <div className="text-primary">{icon}</div>
      <h3 className="mt-3 font-[family-name:var(--font-geist)] text-[16px] font-semibold text-foreground">
        {title}
      </h3>
      <p className="mt-1 text-[13px] text-foreground-secondary">
        {description}
      </p>
    </Surface>
  );
}

function ManualCreateForm({
  selectedGoal,
  projectTemplate,
  onCreated,
}: {
  selectedGoal: LaunchGoal;
  projectTemplate: ProjectTemplate;
  onCreated: (project: Project, visibility: ProjectVisibility) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [proofClaim, setProofClaim] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [supportingLinkInput, setSupportingLinkInput] = useState("");
  const [supportingLinks, setSupportingLinks] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<ProjectVisibility>("link");
  const [submitting, setSubmitting] = useState<ProjectVisibility | null>(null);
  const activeGoal = getCreateGoal(selectedGoal);
  const pendingSupportingLink = normalizeEvidenceLink(supportingLinkInput);
  const packetSupportingLinks = useMemo(() => {
    if (
      !pendingSupportingLink ||
      supportingLinks.includes(pendingSupportingLink)
    ) {
      return supportingLinks;
    }
    return [...supportingLinks, pendingSupportingLink].slice(0, 5);
  }, [pendingSupportingLink, supportingLinks]);
  const hasCredibilityArtifact = Boolean(
    repoUrl.trim() ||
    liveUrl.trim() ||
    coverImageUrl ||
    packetSupportingLinks.length > 0,
  );
  const canCreate = Boolean(title.trim() && hasCredibilityArtifact);
  const previewAction = useMemo(
    () =>
      getNextProofAction({
        description,
        proofClaim,
        repoUrl,
        liveUrl,
        coverImageUrl,
        supportingLinks: packetSupportingLinks,
        projectTemplate,
      }),
    [
      description,
      proofClaim,
      repoUrl,
      liveUrl,
      coverImageUrl,
      packetSupportingLinks,
      projectTemplate,
    ],
  );

  const addSupportingLink = useCallback(() => {
    const link = normalizeEvidenceLink(supportingLinkInput);
    if (!link) {
      toast.error("Paste a URL for supporting evidence.");
      return;
    }
    if (supportingLinks.length >= 5 || supportingLinks.includes(link)) {
      setSupportingLinkInput("");
      return;
    }
    setSupportingLinks((prev) => [...prev, link]);
    setSupportingLinkInput("");
  }, [supportingLinkInput, supportingLinks]);

  const handleSubmit = useCallback(
    async (privacy: ProjectVisibility) => {
      if (!title.trim()) {
        return;
      }
      if (!hasCredibilityArtifact) {
        toast.error("Add at least one credibility artifact.");
        return;
      }
      setSubmitting(privacy);
      try {
        const token = await getIdToken();
        if (!token) {
          toast.error("Sign in required");
          setSubmitting(null);
          return;
        }
        const res = await fetch("/api/builder/projects", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || undefined,
            category: projectTemplate.category,
            builderRole: projectTemplate.defaultRole,
            primarySkills: projectTemplate.skillExamples.slice(0, 4),
            privacy,
            proofStatements: proofClaim.trim()
              ? [proofClaim.trim()]
              : undefined,
            currentAsk: activeGoal.currentAsk,
            githubRepoUrl: repoUrl.trim() || undefined,
            projectUrl: liveUrl.trim() || undefined,
            coverImageUrl: coverImageUrl || undefined,
            evidenceBindings:
              packetSupportingLinks.length > 0
                ? { customUrls: packetSupportingLinks }
                : undefined,
          }),
        });
        if (!res.ok) {
          toast.error("Couldn't create project. Try again.");
          return;
        }
        const data = (await res.json()) as { project: Project };
        onCreated(data.project, privacy);
      } finally {
        setSubmitting(null);
      }
    },
    [
      title,
      description,
      proofClaim,
      repoUrl,
      liveUrl,
      coverImageUrl,
      packetSupportingLinks,
      hasCredibilityArtifact,
      onCreated,
      activeGoal.currentAsk,
      projectTemplate,
    ],
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
      <Surface variant="raised" radius="lg" padding="xl">
        <div className="flex flex-col gap-4">
          <Field label="Project name">
            <Input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What are you building?"
              className="h-10 rounded-input text-[14px]"
            />
          </Field>
          <Field label="What does it do?">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={projectTemplate.descriptionPlaceholder}
              className="h-[96px] resize-y rounded-input text-[14px]"
            />
          </Field>
          <Field label="What this shows" optional>
            <Textarea
              value={proofClaim}
              onChange={(e) => setProofClaim(e.target.value)}
              placeholder={projectTemplate.proofPlaceholder}
              className="h-[88px] resize-y rounded-input text-[14px]"
            />
          </Field>
          <Field label="Repo URL" requiredHint>
            <Input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="github.com/you/project"
              className="h-10 rounded-input text-[14px]"
            />
          </Field>
          <Field label="Live URL" requiredHint>
            <Input
              type="url"
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="yourproject.com"
              className="h-10 rounded-input text-[14px]"
            />
          </Field>
          <Field label="Cover image" requiredHint>
            <NewProjectCoverUpload
              coverImageUrl={coverImageUrl}
              onUploaded={setCoverImageUrl}
            />
          </Field>
          <Field label="Supporting evidence links" optional>
            <div className="flex flex-wrap gap-1.5">
              {supportingLinks.map((link) => (
                <Badge
                  key={link}
                  variant="secondary"
                  size="md"
                  animated={false}
                  className="gap-1 rounded-full"
                >
                  {evidenceLinkLabel(link)}
                  <button
                    type="button"
                    onClick={() =>
                      setSupportingLinks(
                        supportingLinks.filter((item) => item !== link),
                      )
                    }
                    className="text-foreground-secondary hover:text-foreground"
                    aria-label={`Remove ${link}`}
                  >
                    ×
                  </button>
                </Badge>
              ))}
              {supportingLinks.length < 5 && (
                <input
                  type="url"
                  value={supportingLinkInput}
                  onChange={(e) => setSupportingLinkInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSupportingLink();
                    }
                  }}
                  placeholder={projectTemplate.evidencePlaceholder}
                  className="h-7 min-w-[120px] flex-1 rounded-control bg-transparent px-2 text-[13px] text-foreground placeholder:text-foreground-secondary/60 outline-none"
                />
              )}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-foreground-secondary">
              Press Enter after each link. These become packet evidence, not
              public profile tags.
            </p>
          </Field>

          <VisibilityChoice value={visibility} onChange={setVisibility} />

          <Button
            onClick={() => void handleSubmit(visibility)}
            disabled={!canCreate || submitting !== null}
            isLoading={submitting === visibility}
            size="lg"
            block
            className="mt-2 rounded-full text-[13px] font-semibold"
          >
            {visibility === "link"
              ? "Create link-only project"
              : visibility === "public"
                ? "Publish public project"
                : "Save private draft"}
          </Button>
          {!hasCredibilityArtifact && (
            <p className="text-center text-[12px] text-foreground-secondary">
              Add a repo, live URL, cover image, or supporting evidence link so
              the project has evidence on day one.
            </p>
          )}
        </div>
      </Surface>

      <div className="space-y-4">
        <ProjectPagePreview
          title={title}
          description={description}
          repoUrl={repoUrl}
          liveUrl={liveUrl}
          coverImageUrl={coverImageUrl}
          proofClaim={proofClaim}
          supportingLinks={packetSupportingLinks}
          visibility={visibility}
          goal={activeGoal}
          projectTemplate={projectTemplate}
        />
        <TemplateEvidencePanel projectTemplate={projectTemplate} />
        <ProofActionPanel goal={activeGoal} action={previewAction} />
        <Surface
          variant="accent"
          radius="md"
          padding="md"
          className="space-y-2"
        >
          <div className="flex items-center gap-2">
            <Send size={15} strokeWidth={1.5} className="text-primary" />
            <h3 className="text-[13px] font-semibold text-foreground">
              Vouch request prompt
            </h3>
          </div>
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Once this project exists, Buffalo will create a project-specific
            vouch request link you can send to someone who saw the work happen.
          </p>
        </Surface>
      </div>
    </div>
  );
}

function getNextProofAction({
  description,
  proofClaim,
  repoUrl,
  liveUrl,
  coverImageUrl,
  supportingLinks,
  projectTemplate,
}: {
  description: string;
  proofClaim: string;
  repoUrl: string;
  liveUrl: string;
  coverImageUrl: string;
  supportingLinks: string[];
  projectTemplate: ProjectTemplate;
}) {
  if (
    !repoUrl.trim() &&
    !liveUrl.trim() &&
    !coverImageUrl &&
    supportingLinks.length === 0
  ) {
    return `Attach one inspectable artifact: ${projectTemplate.evidenceExamples
      .slice(0, 3)
      .join(", ")
      .toLowerCase()}.`;
  }
  if (!description.trim()) {
    return "Add a direct one-sentence summary of what this project does.";
  }
  if (!proofClaim.trim()) {
    return "Write the what-this-shows statement people should remember after scanning the project.";
  }
  return "Request one vouch from someone who saw the work happen.";
}

function normalizeEvidenceLink(value: string) {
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
    const url = new URL(normalizeEvidenceLink(value) || value);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function ProjectPagePreview({
  title,
  description,
  repoUrl,
  liveUrl,
  coverImageUrl,
  proofClaim,
  supportingLinks,
  visibility,
  goal,
  projectTemplate,
}: {
  title: string;
  description: string;
  repoUrl: string;
  liveUrl: string;
  coverImageUrl: string;
  proofClaim: string;
  supportingLinks: string[];
  visibility: ProjectVisibility;
  goal: CreateGoalOption;
  projectTemplate: ProjectTemplate;
}) {
  const visibilityMeta =
    visibility === "public"
      ? { label: "Public", variant: "success" as const }
      : visibility === "link"
        ? { label: "Link-only", variant: "info" as const }
        : { label: "Private", variant: "secondary" as const };
  const evidence = [
    repoUrl.trim() ? "Repo" : null,
    liveUrl.trim() ? "Live URL" : null,
    coverImageUrl ? "Cover" : null,
    ...supportingLinks.slice(0, 3).map(evidenceLinkLabel),
  ].filter((item): item is string => Boolean(item));

  return (
    <Surface variant="panel" radius="lg" padding="lg" className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
            Generated project preview
          </p>
          <h2 className="mt-2 text-[22px] font-semibold leading-tight text-foreground">
            {title.trim() || "Untitled project"}
          </h2>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge
            variant={visibilityMeta.variant}
            size="sm"
            animated={false}
            className="rounded-full"
          >
            {visibilityMeta.label}
          </Badge>
          <Badge
            variant="secondary"
            size="sm"
            animated={false}
            className="rounded-full"
          >
            {projectTemplate.shortLabel}
          </Badge>
        </div>
      </div>

      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt=""
          className="aspect-[16/7] w-full rounded-input object-cover"
        />
      ) : (
        <div className="flex aspect-[16/7] items-center justify-center rounded-input border border-divider bg-background text-[13px] text-foreground-secondary">
          Cover preview appears here
        </div>
      )}

      <p className="text-[14px] leading-relaxed text-foreground-secondary">
        {description.trim() ||
          "Buffalo will turn the fields on the left into a focused project page you can share and send."}
      </p>

      <div className="divide-y divide-divider rounded-panel border border-divider bg-background">
        <div className="px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
            What this shows
          </p>
          <p className="mt-1 text-[13px] text-foreground">
            {proofClaim.trim() ||
              "Add the specific thing this project shows about your work."}
          </p>
        </div>
        <div className="px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
            Density lens
          </p>
          <p className="mt-1 text-[13px] text-foreground">
            {projectTemplate.domainCheck.label}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-foreground-secondary">
            {projectTemplate.domainCheck.nextAction}
          </p>
        </div>
        <div className="px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
            Send goal
          </p>
          <p className="mt-1 text-[13px] text-foreground">
            {goal.label} · {goal.audience}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-foreground-secondary">
            {goal.currentAsk}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {evidence.length > 0 ? (
          evidence.map((item) => (
            <Badge
              key={item}
              variant="secondary"
              size="sm"
              animated={false}
              className="rounded-full"
            >
              {item}
            </Badge>
          ))
        ) : (
          <Badge
            variant="warning"
            size="sm"
            animated={false}
            className="rounded-full"
          >
            Evidence needed
          </Badge>
        )}
      </div>
    </Surface>
  );
}

function TemplateEvidencePanel({
  projectTemplate,
}: {
  projectTemplate: ProjectTemplate;
}) {
  return (
    <Surface variant="accent" radius="md" padding="md" className="space-y-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
          Starter evidence
        </p>
        <h3 className="mt-1 text-[13px] font-semibold text-foreground">
          {projectTemplate.label}
        </h3>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {projectTemplate.evidenceExamples.map((example) => (
          <Badge
            key={example}
            variant="secondary"
            size="sm"
            animated={false}
            className="rounded-full"
          >
            {example}
          </Badge>
        ))}
      </div>
    </Surface>
  );
}

function ProofActionPanel({
  action,
  goal,
}: {
  action: string;
  goal: CreateGoalOption;
}) {
  return (
    <Surface variant="panel" radius="md" padding="md" className="space-y-2">
      <div className="flex items-center gap-2">
        <CheckCircle2 size={15} strokeWidth={1.5} className="text-success" />
        <h3 className="text-[13px] font-semibold text-foreground">
          Next-best project action
        </h3>
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
        {goal.label} · {goal.audience}
      </p>
      <p className="text-[13px] leading-relaxed text-foreground-secondary">
        {action}
      </p>
    </Surface>
  );
}

function CreatedProjectLaunch({
  projects,
  source,
  selectedGoal,
  builderHandle,
  onSetVisibility,
}: {
  projects: Project[];
  source: Path;
  selectedGoal: LaunchGoal;
  builderHandle: string | null;
  onSetVisibility: (project: Project, visibility: ProjectVisibility) => void;
}) {
  const primaryProject = projects[0];
  const activeGoal = getCreateGoal(selectedGoal);
  const [copyingVouch, setCopyingVouch] = useState(false);
  const projectCountLabel =
    projects.length === 1
      ? "1 project created"
      : `${projects.length} projects created`;

  const copyVouchRequest = useCallback(async () => {
    if (!primaryProject || copyingVouch) {
      return;
    }
    setCopyingVouch(true);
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
          projectId: primaryProject.id,
          note: `Vouch for ${primaryProject.title}: ${
            primaryProject.proofStatements?.[0] ??
            primaryProject.currentAsk ??
            activeGoal.currentAsk
          }`.slice(0, 200),
        }),
      });
      if (!res.ok) {
        throw new Error("Unable to create vouch request");
      }
      const data = (await res.json()) as { url: string };
      await navigator.clipboard.writeText(data.url);
      toast.success("Vouch request link copied");
    } catch {
      toast.error("Couldn't create vouch request.");
    } finally {
      setCopyingVouch(false);
    }
  }, [activeGoal.currentAsk, copyingVouch, primaryProject]);

  if (!primaryProject) {
    return null;
  }

  const projectTemplate =
    getProjectTemplateByCategory(primaryProject.category) ??
    getProjectTemplate("software");
  const publicPath = builderHandle
    ? `/b/${builderHandle}/${primaryProject.slug || primaryProject.id}`
    : null;
  const publicHref =
    publicPath && primaryProject.privacy === "public"
      ? publicPath
      : publicPath &&
          primaryProject.privacy === "link" &&
          primaryProject.shareToken
        ? `${publicPath}?token=${encodeURIComponent(primaryProject.shareToken)}`
        : null;
  const nextAction = getNextProofAction({
    description: primaryProject.description ?? "",
    proofClaim: primaryProject.proofStatements?.[0] ?? "",
    repoUrl: primaryProject.githubRepoUrl ?? "",
    liveUrl: primaryProject.projectUrl ?? "",
    coverImageUrl: primaryProject.coverImageUrl ?? "",
    supportingLinks: primaryProject.evidenceBindings?.customUrls ?? [],
    projectTemplate,
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
      <Surface variant="raised" radius="lg" padding="xl" className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Badge
              variant={
                primaryProject.privacy === "public"
                  ? "success"
                  : primaryProject.privacy === "link"
                    ? "info"
                    : "secondary"
              }
              size="sm"
              animated={false}
              className="rounded-full"
            >
              {primaryProject.privacy === "public"
                ? "Published"
                : primaryProject.privacy === "link"
                  ? "Link-only"
                  : "Draft saved"}
            </Badge>
            <h1 className="mt-3 text-[28px] font-semibold leading-tight text-foreground">
              {projectCountLabel}
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-foreground-secondary">
              {source === "github"
                ? `The imported repo is now a ${activeGoal.label.toLowerCase()} project page.`
                : `Your profile now includes this ${activeGoal.label.toLowerCase()} project page and the evidence you added.`}
            </p>
          </div>
          <CheckCircle2 size={26} strokeWidth={1.5} className="text-success" />
        </div>

        <ProjectPagePreview
          title={primaryProject.title}
          description={primaryProject.description ?? ""}
          repoUrl={primaryProject.githubRepoUrl ?? ""}
          liveUrl={primaryProject.projectUrl ?? ""}
          coverImageUrl={primaryProject.coverImageUrl ?? ""}
          proofClaim={primaryProject.proofStatements?.[0] ?? ""}
          supportingLinks={primaryProject.evidenceBindings?.customUrls ?? []}
          visibility={
            primaryProject.privacy === "public"
              ? "public"
              : primaryProject.privacy === "link"
                ? "link"
                : "private"
          }
          goal={activeGoal}
          projectTemplate={projectTemplate}
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Button asChild size="lg" variant="secondary" block>
            <Link href={`/app/projects/${primaryProject.id}`}>
              <ExternalLink size={16} strokeWidth={1.5} />
              Open project
            </Link>
          </Button>
          <Button asChild size="lg" block>
            <Link href={`/app/projects/${primaryProject.id}/improve`}>
              <Eye size={16} strokeWidth={1.5} />
              Fix gaps
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary" block>
            <Link href={`/app/projects/${primaryProject.id}/share`}>
              <Send size={16} strokeWidth={1.5} />
              Send kit
            </Link>
          </Button>
        </div>

        {primaryProject.privacy === "private" && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              onClick={() => onSetVisibility(primaryProject, "link")}
              size="lg"
              block
            >
              Create link-only link
            </Button>
            <Button
              onClick={() => onSetVisibility(primaryProject, "public")}
              variant="secondary"
              size="lg"
              block
            >
              Publish public page
            </Button>
          </div>
        )}

        {primaryProject.privacy === "link" && (
          <Button
            onClick={() => onSetVisibility(primaryProject, "public")}
            variant="secondary"
            size="lg"
            block
          >
            Publish publicly
          </Button>
        )}

        {publicHref && (
          <Button asChild variant="link">
            <Link href={publicHref}>
              {primaryProject.privacy === "link"
                ? "Open link-only page"
                : "View public page"}
            </Link>
          </Button>
        )}
      </Surface>

      <div className="space-y-4">
        <ProofActionPanel
          goal={activeGoal}
          action={
            nextAction ===
            "Request one vouch from someone who saw the work happen."
              ? activeGoal.afterCreateAction
              : nextAction
          }
        />
        <Surface
          variant="accent"
          radius="lg"
          padding="lg"
          className="space-y-4"
        >
          <div className="flex items-center gap-2">
            <Send size={16} strokeWidth={1.5} className="text-primary" />
            <h2 className="text-[15px] font-semibold text-foreground">
              Request a vouch
            </h2>
          </div>
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Send this to one person who watched you build, test, use, or ship
            the project. The link is tied to this project.
          </p>
          <Button
            onClick={() => void copyVouchRequest()}
            isLoading={copyingVouch}
            leftIcon={<Clipboard size={16} strokeWidth={1.5} />}
            block
          >
            Copy vouch request
          </Button>
        </Surface>
      </div>
    </div>
  );
}

function NewProjectCoverUpload({
  coverImageUrl,
  onUploaded,
}: {
  coverImageUrl: string;
  onUploaded: (url: string) => void;
}) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const upload = useCallback(
    (file: File) => {
      if (!storage) {
        toast.error("Uploads are unavailable right now.");
        return;
      }
      if (!COVER_TYPES.includes(file.type)) {
        toast.error("Use a JPG, PNG, or WebP image.");
        return;
      }
      if (file.size > COVER_MAX_BYTES) {
        toast.error("Cover image must be under 5MB.");
        return;
      }
      const userId = getAuth().currentUser?.uid;
      if (!userId) {
        toast.error("Sign in required");
        return;
      }
      const uid = globalThis.crypto.randomUUID();
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const storageRef = ref(storage, `covers/${userId}/drafts/${uid}.${ext}`);
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type,
      });
      setUploading(true);
      setProgress(0);
      task.on(
        "state_changed",
        (snapshot) => {
          setProgress(
            Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
          );
        },
        () => {
          toast.error("Cover upload failed.");
          setUploading(false);
          setProgress(0);
        },
        () => {
          void (async () => {
            const url = await getDownloadURL(task.snapshot.ref);
            onUploaded(url);
            toast.success("Cover image uploaded");
            setUploading(false);
            setProgress(0);
          })();
        },
      );
    },
    [onUploaded],
  );

  return (
    <Surface
      variant="panel"
      radius="md"
      padding="none"
      className="overflow-hidden"
    >
      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt=""
          className="aspect-[16/7] w-full object-cover"
        />
      ) : (
        <div className="flex aspect-[16/7] items-center justify-center text-[13px] text-foreground-secondary">
          No cover selected
        </div>
      )}
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <p className="text-[12px] text-foreground-secondary">
          {uploading ? `${progress}% uploaded` : "JPG, PNG, or WebP under 5MB"}
        </p>
        <Button asChild size="sm" isLoading={uploading}>
          <label htmlFor={inputId} className="cursor-pointer">
            {uploading ? "Uploading..." : "Upload"}
          </label>
        </Button>
        <input
          id={inputId}
          type="file"
          accept={COVER_TYPES.join(",")}
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              upload(file);
            }
            e.currentTarget.value = "";
          }}
          className="sr-only"
        />
      </div>
    </Surface>
  );
}

function Field({
  label,
  optional,
  requiredHint,
  children,
}: {
  label: string;
  optional?: boolean;
  requiredHint?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 font-[family-name:var(--font-geist)] text-[13px] font-semibold text-foreground">
        {label}
        {optional && (
          <Badge
            variant="secondary"
            size="sm"
            animated={false}
            className="rounded-full px-1.5 py-0.5 text-[10px]"
          >
            optional
          </Badge>
        )}
        {requiredHint && (
          <Badge
            variant="info"
            size="sm"
            animated={false}
            className="rounded-full px-1.5 py-0.5 text-[10px]"
          >
            one required
          </Badge>
        )}
      </span>
      {children}
    </label>
  );
}
