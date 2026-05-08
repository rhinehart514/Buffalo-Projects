"use client";

import { getAuth } from "firebase/auth";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { ArrowLeft, FilePlus, GitBranch } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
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
const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function NewProjectPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading: authLoading } = useAuthStore();
  const [hasGithub, setHasGithub] = useState<boolean | null>(null);
  const [path, setPath] = useState<Path>("manual");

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
          builder: { githubUsername?: string } | null;
        };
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
  }, [user, authLoading, params]);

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
        title="Start with one project people can see."
        description="Import a repo or describe the work manually. The goal is not a perfect portfolio entry. The goal is one proof page people can inspect, share, and remember."
      />

      <div className="mx-auto mb-6 grid max-w-[640px] grid-cols-1 gap-3 sm:grid-cols-2">
        <PathTile
          active={path === "github"}
          icon={<GitBranch size={24} strokeWidth={1.5} />}
          title="Import from GitHub"
          description="Turn an existing repo into a project page people can inspect."
          onClick={() => setPath("github")}
        />
        <PathTile
          active={path === "manual"}
          icon={<FilePlus size={24} strokeWidth={1.5} />}
          title="Create manually"
          description="Describe work and attach inspectable evidence."
          onClick={() => setPath("manual")}
        />
      </div>

      <div className="mx-auto max-w-[640px]">
        {path === "github" ? (
          hasGithub === null ? (
            <Surface
              variant="panel"
              radius="lg"
              className="h-[200px] animate-pulse"
            />
          ) : hasGithub ? (
            <GitHubImportPicker
              onClose={() => router.push("/app/projects")}
              onImported={(projects) => {
                if (projects.length === 1 && projects[0]) {
                  router.push(`/app/projects/${projects[0].id}/readiness`);
                  return;
                }
                router.push(
                  projects.length > 1 ? "/app/proof" : "/app/projects",
                );
              }}
            />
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
                <Link href="/app/integrations">Connect</Link>
              </Button>
            </Surface>
          )
        ) : (
          <ManualCreateForm
            onCreated={(p) => router.push(`/app/projects/${p.id}`)}
          />
        )}
      </div>
    </PageShell>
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

function ManualCreateForm({ onCreated }: { onCreated: (p: Project) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [proofClaim, setProofClaim] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const hasCredibilityArtifact = Boolean(
    repoUrl.trim() || liveUrl.trim() || coverImageUrl,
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

  const handleSubmit = useCallback(async () => {
    if (!title.trim()) {
      return;
    }
    if (!hasCredibilityArtifact) {
      toast.error("Add at least one credibility artifact.");
      return;
    }
    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        setSubmitting(false);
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
          proofStatements: proofClaim.trim() ? [proofClaim.trim()] : undefined,
          githubRepoUrl: repoUrl.trim() || undefined,
          projectUrl: liveUrl.trim() || undefined,
          coverImageUrl: coverImageUrl || undefined,
          evidenceBindings: tags.length > 0 ? { customUrls: tags } : undefined,
        }),
      });
      if (!res.ok) {
        toast.error("Couldn't create project. Try again.");
        return;
      }
      const data = (await res.json()) as { project: Project };
      onCreated(data.project);
    } finally {
      setSubmitting(false);
    }
  }, [
    title,
    description,
    proofClaim,
    repoUrl,
    liveUrl,
    coverImageUrl,
    tags,
    hasCredibilityArtifact,
    onCreated,
  ]);

  return (
    <Surface variant="raised" radius="lg" padding="xl">
      <div className="flex flex-col gap-4">
        <Field label="Project name">
          <Input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What are you building?"
            className="h-10 rounded-[12px] text-[14px]"
          />
        </Field>
        <Field label="What does it do?">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="One or two sentences. Be direct."
            className="h-[96px] resize-y rounded-[12px] text-[14px]"
          />
        </Field>
        <Field label="What should people notice?" optional>
          <Textarea
            value={proofClaim}
            onChange={(e) => setProofClaim(e.target.value)}
            placeholder="Example: I turned a vague problem into a shipped tool people can test."
            className="h-[88px] resize-y rounded-[12px] text-[14px]"
          />
        </Field>
        <Field label="Repo URL" requiredHint>
          <Input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="github.com/you/project"
            className="h-10 rounded-[12px] text-[14px]"
          />
        </Field>
        <Field label="Live URL" requiredHint>
          <Input
            type="url"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="yourproject.com"
            className="h-10 rounded-[12px] text-[14px]"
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
                className="h-7 min-w-[120px] flex-1 rounded-[10px] bg-transparent px-2 text-[13px] text-foreground placeholder:text-foreground-secondary/60 outline-none"
              />
            )}
          </div>
        </Field>

        <Button
          onClick={() => void handleSubmit()}
          disabled={!title.trim() || !hasCredibilityArtifact || submitting}
          isLoading={submitting}
          size="lg"
          block
          className="mt-2 rounded-full text-[13px] font-semibold"
        >
          Create project
        </Button>
        {!hasCredibilityArtifact && (
          <p className="text-center text-[12px] text-foreground-secondary">
            Add a repo, live URL, or cover image so the page has evidence on day
            one.
          </p>
        )}
      </div>
    </Surface>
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
