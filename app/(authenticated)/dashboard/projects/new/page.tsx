"use client";

import { ArrowLeft, FilePlus, GitBranch } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { GitHubImportPicker } from "../../components/GitHubImportPicker";

import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/accelerator";

type Path = "github" | "manual";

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
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-50"
        style={{
          left: "50%",
          top: 100,
          transform: "translateX(-50%)",
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.12) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-[1100px] px-8 py-8 pl-24">
        <div className="mb-6">
          <Link
            href="/dashboard/projects"
            className="inline-flex items-center gap-2 text-[13px] text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          >
            <ArrowLeft size={16} strokeWidth={1.5} />
            Back to Projects
          </Link>
        </div>

        {/* Block 1 — Title Row */}
        <div className="mb-8">
          <h1 className="text-[28px] font-bold leading-[1.1] tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            New project
          </h1>
          <p className="mt-1 text-[13px] text-[#8B8FA5]">
            Add a project to your page
          </p>
        </div>

        {/* Block 2 — Path Picker */}
        <div className="mx-auto mb-6 grid max-w-[640px] grid-cols-2 gap-4">
          <PathTile
            active={path === "github"}
            icon={<GitBranch size={24} strokeWidth={1.5} />}
            title="Import from GitHub"
            description="Pull in repos you've already built."
            onClick={() => setPath("github")}
          />
          <PathTile
            active={path === "manual"}
            icon={<FilePlus size={24} strokeWidth={1.5} />}
            title="Create manually"
            description="Name it, describe it, link it."
            onClick={() => setPath("manual")}
          />
        </div>

        {/* Block 3/4 — Form */}
        <div className="mx-auto max-w-[640px]">
          {path === "github" ? (
            hasGithub === null ? (
              <div className="h-[200px] animate-pulse rounded-[20px] bg-[rgba(255,255,255,0.024)]" />
            ) : hasGithub ? (
              <GitHubImportPicker
                onClose={() => router.push("/dashboard/projects")}
                onImported={() => {
                  router.push("/dashboard/projects");
                }}
              />
            ) : (
              <div className="rounded-[20px] border border-[rgba(59,130,246,0.18)] bg-[#FFFFFF09] p-6 backdrop-blur-[56px]">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-[16px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                      Connect GitHub to import
                    </h3>
                    <p className="mt-1 text-[13px] text-[#8B8FA5]">
                      Connect once and your repos appear here.
                    </p>
                  </div>
                  <Link
                    href="/dashboard/integrations"
                    className="inline-flex h-10 items-center rounded-[12px] bg-[#EAEDF3] px-5 text-[13px] font-semibold text-[#0A0D14]"
                  >
                    Connect
                  </Link>
                </div>
              </div>
            )
          ) : (
            <ManualCreateForm
              onCreated={(p) => router.push(`/dashboard/projects/${p.id}`)}
            />
          )}
        </div>
      </div>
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
    <button
      onClick={onClick}
      className={`rounded-[20px] border bg-[#FFFFFF09] p-5 text-left backdrop-blur-[56px] transition-all ${
        active
          ? "border-[rgba(59,130,246,0.25)] shadow-[0_0_0_2px_rgba(59,130,246,0.15)]"
          : "border-[#FFFFFF10] opacity-60 hover:opacity-100"
      }`}
    >
      <div className="text-[#3B82F6]">{icon}</div>
      <h3 className="mt-3 text-[16px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
        {title}
      </h3>
      <p className="mt-1 text-[13px] text-[#8B8FA5]">{description}</p>
    </button>
  );
}

function ManualCreateForm({ onCreated }: { onCreated: (p: Project) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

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
          githubRepoUrl: repoUrl.trim() || undefined,
          projectUrl: liveUrl.trim() || undefined,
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
  }, [title, description, repoUrl, liveUrl, onCreated]);

  return (
    <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)]">
      <div className="flex flex-col gap-4">
        <Field label="Project name">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What are you building?"
            className="h-10 w-full rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none focus:border-[rgba(59,130,246,0.2)]"
          />
        </Field>
        <Field label="What does it do?">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="One or two sentences. Be direct."
            className="h-[96px] w-full resize-y rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 py-2.5 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none focus:border-[rgba(59,130,246,0.2)]"
          />
        </Field>
        <Field label="Repo URL" optional>
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="github.com/you/project"
            className="h-10 w-full rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none focus:border-[rgba(59,130,246,0.2)]"
          />
        </Field>
        <Field label="Live URL" optional>
          <input
            type="url"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="yourproject.com"
            className="h-10 w-full rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none focus:border-[rgba(59,130,246,0.2)]"
          />
        </Field>
        <Field label="Tags" optional>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 rounded-full bg-[#FFFFFF06] px-2.5 py-1 text-[12px] font-medium text-[#EAEDF3]"
              >
                {t}
                <button
                  onClick={() => setTags(tags.filter((x) => x !== t))}
                  className="text-[#5C6078] hover:text-[#EAEDF3]"
                  aria-label={`Remove ${t}`}
                >
                  ×
                </button>
              </span>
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
                className="h-7 flex-1 min-w-[120px] rounded-[10px] bg-transparent px-2 text-[13px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none"
              />
            )}
          </div>
        </Field>

        <button
          onClick={() => void handleSubmit()}
          disabled={!title.trim() || submitting}
          className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-[12px] bg-[#EAEDF3] text-[13px] font-semibold text-[#0A0D14] shadow-[0_0_24px_rgba(59,130,246,0.18)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? "Creating..." : "Create project"}
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  optional,
  children,
}: {
  label: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
        {label}
        {optional && (
          <span className="rounded-full bg-[#FFFFFF06] px-1.5 py-0.5 text-[10px] font-medium text-[#5C6078]">
            optional
          </span>
        )}
      </span>
      {children}
    </label>
  );
}
