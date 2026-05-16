"use client";

import { getAuth } from "firebase/auth";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import {
  ArrowLeft,
  CheckCircle2,
  Clipboard,
  ExternalLink,
  Eye,
  FilePlus,
  GitBranch,
  Send,
  ShieldCheck,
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
import { storage } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/accelerator";

type Path = "github" | "manual";
type ProjectVisibility = "private" | "link" | "public";
type CreatedProjectResult = {
  projects: Project[];
  visibility: ProjectVisibility;
  source: Path;
};

const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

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
  const [createdResult, setCreatedResult] =
    useState<CreatedProjectResult | null>(null);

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
    async (projects: Project[], visibility: ProjectVisibility) => {
      if (visibility === "private" || projects.length === 0) {
        return projects;
      }
      const token = await getIdToken();
      if (!token) {
        toast.error("Imported as drafts. Sign in again to share.");
        return projects;
      }
      const updatedProjects = await Promise.all(
        projects.map(async (project) => {
          const res = await fetch(`/api/builder/projects/${project.id}`, {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ privacy: visibility }),
          });
          if (!res.ok) {
            return project;
          }
          const data = (await res.json().catch(() => ({}))) as {
            project?: Project;
          };
          return data.project ?? { ...project, privacy: visibility };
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
        eyebrow="Create proof object"
        title="What did you build?"
        description="Import a repo or describe the work manually. Buffalo turns it into a proof packet with evidence, readiness, publish state, and a next send action."
      />

      <div className="mx-auto mb-6 grid max-w-[640px] grid-cols-1 gap-3 sm:grid-cols-2">
        <PathTile
          active={path === "github"}
          icon={<GitBranch size={24} strokeWidth={1.5} />}
          title="Import from GitHub"
          description="Turn an existing repo into project proof people can inspect."
          onClick={() => setPath("github")}
        />
        <PathTile
          active={path === "manual"}
          icon={<FilePlus size={24} strokeWidth={1.5} />}
          title="Create manually"
          description="Describe the project and attach one proof item."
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
                      );
                      setCreatedResult({
                        projects: finalized,
                        visibility: importVisibility,
                        source: "github",
                      });
                    })();
                  }}
                />
              </div>
              <div className="space-y-4">
                <ProjectPagePreview
                  title="Imported repo"
                  description="Select a repo and Buffalo will turn its README, repo URL, and language signal into project proof."
                  repoUrl="github.com/you/repo"
                  liveUrl=""
                  coverImageUrl=""
                  proofClaim="Generated from GitHub evidence."
                  tags={["repo", "source"]}
                  visibility={importVisibility}
                />
                <ProofActionPanel
                  action={
                    importVisibility === "public"
                      ? "After import, tighten the what-this-proves claim, then send the strongest link or request one vouch."
                      : importVisibility === "link"
                        ? "After import, tighten the claim, copy the link-only packet, then request one vouch."
                        : "Save the repo as a draft, fix the biggest proof gap, then share when the claim is specific."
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
                <Link href="/app/sources">Connect</Link>
              </Button>
            </Surface>
          )
        ) : (
          <ManualCreateForm
            onCreated={(project, visibility) => {
              setCreatedResult({
                projects: [project],
                visibility,
                source: "manual",
              });
            }}
          />
        )}
      </div>
    </PageShell>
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
    <div className="grid grid-cols-1 gap-2 rounded-overlay border border-glass-border bg-glass-fill p-1 sm:grid-cols-3">
      <button
        type="button"
        onClick={() => onChange("private")}
        className={`rounded-input px-3 py-2 text-left text-[12px] transition-colors ${
          value === "private"
            ? "bg-white/10 text-foreground"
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
        onClick={() => onChange("link")}
        className={`rounded-input px-3 py-2 text-left text-[12px] transition-colors ${
          value === "link"
            ? "bg-white/10 text-foreground"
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
        onClick={() => onChange("public")}
        className={`rounded-input px-3 py-2 text-left text-[12px] transition-colors ${
          value === "public"
            ? "bg-white/10 text-foreground"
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
    </div>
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
  onCreated,
}: {
  onCreated: (project: Project, visibility: ProjectVisibility) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [proofClaim, setProofClaim] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<ProjectVisibility>("link");
  const [submitting, setSubmitting] = useState<ProjectVisibility | null>(null);
  const hasCredibilityArtifact = Boolean(
    repoUrl.trim() || liveUrl.trim() || coverImageUrl,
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
      }),
    [description, proofClaim, repoUrl, liveUrl, coverImageUrl],
  );

  const addTag = useCallback(() => {
    const t = tagInput.trim();
    if (!t || tags.length >= 5 || tags.includes(t)) {
      setTagInput("");
      return;
    }
    setTags((prev) => [...prev, t]);
    setTagInput("");
  }, [tagInput, tags]);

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
            privacy,
            proofStatements: proofClaim.trim()
              ? [proofClaim.trim()]
              : undefined,
            githubRepoUrl: repoUrl.trim() || undefined,
            projectUrl: liveUrl.trim() || undefined,
            coverImageUrl: coverImageUrl || undefined,
            evidenceBindings:
              tags.length > 0 ? { customUrls: tags } : undefined,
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
      tags,
      hasCredibilityArtifact,
      onCreated,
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
              placeholder="One or two sentences. Be direct."
              className="h-[96px] resize-y rounded-input text-[14px]"
            />
          </Field>
          <Field label="What this proves" optional>
            <Textarea
              value={proofClaim}
              onChange={(e) => setProofClaim(e.target.value)}
              placeholder="Example: I turned a vague problem into a shipped tool people can test."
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
          <Field label="Tags" optional>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <Badge
                  key={t}
                  variant="secondary"
                  size="md"
                  animated={false}
                  className="gap-1 rounded-full"
                >
                  {t}
                  <button
                    onClick={() => setTags(tags.filter((x) => x !== t))}
                    className="text-foreground-secondary hover:text-foreground"
                    aria-label={`Remove ${t}`}
                  >
                    ×
                  </button>
                </Badge>
              ))}
              {tags.length < 5 && (
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="Add tag and press Enter"
                  className="h-7 min-w-[120px] flex-1 rounded-control bg-transparent px-2 text-[13px] text-foreground placeholder:text-foreground-secondary/60 outline-none"
                />
              )}
            </div>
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
              ? "Create link-only packet"
              : visibility === "public"
                ? "Publish public packet"
                : "Save private draft"}
          </Button>
          {!hasCredibilityArtifact && (
            <p className="text-center text-[12px] text-foreground-secondary">
              Add a repo, live URL, or cover image so the project has evidence
              on day one.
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
          tags={tags}
          visibility={visibility}
        />
        <ProofActionPanel action={previewAction} />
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
}: {
  description: string;
  proofClaim: string;
  repoUrl: string;
  liveUrl: string;
  coverImageUrl: string;
}) {
  if (!repoUrl.trim() && !liveUrl.trim() && !coverImageUrl) {
    return "Attach one inspectable artifact: a repo, live URL, or screenshot.";
  }
  if (!description.trim()) {
    return "Add a direct one-sentence summary of what this project does.";
  }
  if (!proofClaim.trim()) {
    return "Write the what-this-proves statement people should remember after scanning the project.";
  }
  return "Request one vouch from someone who saw the work happen.";
}

function ProjectPagePreview({
  title,
  description,
  repoUrl,
  liveUrl,
  coverImageUrl,
  proofClaim,
  tags,
  visibility,
}: {
  title: string;
  description: string;
  repoUrl: string;
  liveUrl: string;
  coverImageUrl: string;
  proofClaim: string;
  tags: string[];
  visibility: ProjectVisibility;
}) {
  const visibilityMeta =
    visibility === "public"
      ? { label: "Public", variant: "green" as const }
      : visibility === "link"
        ? { label: "Link-only", variant: "blue" as const }
        : { label: "Private", variant: "secondary" as const };
  const evidence = [
    repoUrl.trim() ? "Repo" : null,
    liveUrl.trim() ? "Live URL" : null,
    coverImageUrl ? "Cover" : null,
    ...tags.slice(0, 3),
  ].filter((item): item is string => Boolean(item));

  return (
    <Surface variant="panel" radius="lg" padding="lg" className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
            Generated profile preview
          </p>
          <h2 className="mt-2 text-[22px] font-semibold leading-tight text-foreground">
            {title.trim() || "Untitled project"}
          </h2>
        </div>
        <Badge
          variant={visibilityMeta.variant}
          size="sm"
          animated={false}
          className="rounded-full"
        >
          {visibilityMeta.label}
        </Badge>
      </div>

      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt=""
          className="aspect-[16/7] w-full rounded-input object-cover"
        />
      ) : (
        <div className="flex aspect-[16/7] items-center justify-center rounded-input border border-glass-border bg-glass-fill text-[13px] text-foreground-secondary">
          Cover preview appears here
        </div>
      )}

      <p className="text-[14px] leading-relaxed text-foreground-secondary">
        {description.trim() ||
          "Buffalo will turn the fields on the left into a focused proof packet you can publish and send."}
      </p>

      <div className="rounded-input border border-glass-border bg-glass-fill px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
          What this proves
        </p>
        <p className="mt-1 text-[13px] text-foreground">
          {proofClaim.trim() ||
            "Add the specific thing this project proves about your work."}
        </p>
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
            variant="amber"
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

function ProofActionPanel({ action }: { action: string }) {
  return (
    <Surface variant="panel" radius="md" padding="md" className="space-y-2">
      <div className="flex items-center gap-2">
        <CheckCircle2 size={15} strokeWidth={1.5} className="text-success" />
        <h3 className="text-[13px] font-semibold text-foreground">
          Next-best proof action
        </h3>
      </div>
      <p className="text-[13px] leading-relaxed text-foreground-secondary">
        {action}
      </p>
    </Surface>
  );
}

function CreatedProjectLaunch({
  projects,
  source,
  builderHandle,
  onSetVisibility,
}: {
  projects: Project[];
  source: Path;
  builderHandle: string | null;
  onSetVisibility: (project: Project, visibility: ProjectVisibility) => void;
}) {
  const primaryProject = projects[0];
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
          note: `Project vouch for ${primaryProject.title}`,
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
  }, [copyingVouch, primaryProject]);

  if (!primaryProject) {
    return null;
  }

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
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
      <Surface variant="raised" radius="lg" padding="xl" className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Badge
              variant={
                primaryProject.privacy === "public"
                  ? "green"
                  : primaryProject.privacy === "link"
                    ? "blue"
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
                ? "The imported repo is now part of your Buffalo profile."
                : "Your profile now includes this project and the evidence you added."}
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
          tags={primaryProject.evidenceBindings?.customUrls ?? []}
          visibility={
            primaryProject.privacy === "public"
              ? "public"
              : primaryProject.privacy === "link"
                ? "link"
                : "private"
          }
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button asChild size="lg" variant="secondary" block>
            <Link href={`/app/projects/${primaryProject.id}`}>
              <ExternalLink size={16} strokeWidth={1.5} />
              Open project
            </Link>
          </Button>
          <Button asChild size="lg" block>
            <Link href={`/app/projects/${primaryProject.id}/readiness`}>
              <Eye size={16} strokeWidth={1.5} />
              Proof readiness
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
        <ProofActionPanel action={nextAction} />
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
            variant="blue"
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
