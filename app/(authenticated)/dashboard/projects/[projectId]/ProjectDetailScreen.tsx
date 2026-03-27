"use client";

import {
  IconArrowLeft,
  IconBrandGithub,
  IconCheck,
  IconDeviceFloppy,
  IconExternalLink,
  IconLock,
  IconPhoto,
  IconRocket,
  IconShare,
  IconShieldLock,
  IconSparkles,
  IconTrash,
  IconWorld,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import type { Project, ProjectPrivacy } from "@/types/accelerator";

type FieldKey =
  | "title"
  | "description"
  | "projectUrl"
  | "githubRepoUrl"
  | "metricLabel"
  | "metricValue"
  | "coverImageUrl";

export function ProjectDetailScreen() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedFields, setSavedFields] = useState<Set<string>>(new Set());

  // Editable form state
  const [form, setForm] = useState({
    title: "",
    description: "",
    projectUrl: "",
    githubRepoUrl: "",
    metricLabel: "",
    metricValue: "",
    coverImageUrl: "",
  });

  // Track which fields have been edited
  const [dirty, setDirty] = useState<Set<string>>(new Set());

  // Fetch project
  useEffect(() => {
    void (async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        const res = await fetch(`/api/builder/projects/${projectId}`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });

        if (!res.ok) {
          toast.error("Project not found");
          router.push("/dashboard/projects");
          return;
        }

        const data = (await res.json()) as { project: Project };
        setProject(data.project);
        setForm({
          title: data.project.title ?? "",
          description: data.project.description ?? "",
          projectUrl: data.project.projectUrl ?? "",
          githubRepoUrl: data.project.githubRepoUrl ?? "",
          metricLabel: data.project.metricLabel ?? "",
          metricValue: data.project.metricValue ?? "",
          coverImageUrl: data.project.coverImageUrl ?? "",
        });
      } catch (err) {
        console.error("Failed to res:", err);
        toast.error("Failed to load project");
      } finally {
        setLoading(false);
      }
    })();
  }, [projectId, router]);

  const updateField = useCallback((field: FieldKey, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setDirty((prev) => new Set(prev).add(field));
    setSavedFields((prev) => {
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (dirty.size === 0) {
      return;
    }

    setSaving(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const updates: Record<string, string> = {};
      for (const field of dirty) {
        updates[field] = form[field as FieldKey];
      }

      const res = await fetch(`/api/builder/projects/${projectId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updates),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(err?.error ?? "Failed to save");
        return;
      }

      const data = (await res.json()) as { project: Project };
      setProject(data.project);
      setSavedFields(new Set(dirty));
      setDirty(new Set());
      toast.success("Saved");
    } catch (err) {
      console.error("Failed to res:", err);
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  }, [dirty, form, projectId]);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch(`/api/builder/projects/${projectId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (!res.ok) {
        toast.error("Failed to delete project");
        return;
      }

      toast.success("Project deleted");
      router.push("/dashboard/projects");
    } catch (err) {
      console.error("Failed to builder/projects/$:", err);
      toast.error("Failed to delete project");
    } finally {
      setDeleting(false);
    }
  }, [projectId, router]);

  const handlePrivacyChange = useCallback(
    async (privacy: ProjectPrivacy) => {
      if (!project || privacy === project.privacy) {
        return;
      }

      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        const res = await fetch(`/api/builder/projects/${projectId}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ privacy }),
        });

        if (!res.ok) {
          toast.error("Failed to update visibility");
          return;
        }

        const data = (await res.json()) as { project: Project };
        setProject(data.project);
        toast.success(
          privacy === "encrypted"
            ? "Project encrypted"
            : `Visibility set to ${privacy}`,
        );
      } catch (err) {
        console.error("Failed to res:", err);
        toast.error("Failed to update visibility");
      }
    },
    [project, projectId],
  );

  if (loading) {
    return (
      <PageShell title="Project">
        <div className="space-y-6">
          <div className="h-10 w-48 animate-pulse rounded-lg bg-input" />
          <div className="h-64 animate-pulse rounded-xl bg-input" />
        </div>
      </PageShell>
    );
  }

  if (!project) {
    return (
      <PageShell title="Project">
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">Project not found.</p>
          <Link
            href="/dashboard/projects"
            className="text-sm text-primary hover:text-primary/80 transition-colors mt-2 inline-block"
          >
            Back to Projects
          </Link>
        </div>
      </PageShell>
    );
  }

  const privacyConfig: Record<
    ProjectPrivacy,
    { icon: typeof IconLock; label: string; desc: string; color: string }
  > = {
    private: {
      icon: IconLock,
      label: "Private",
      desc: "Only you can see this project",
      color: "text-muted-foreground",
    },
    link: {
      icon: IconShare,
      label: "Shared",
      desc: "Anyone with the link can view",
      color: "text-blue-400",
    },
    public: {
      icon: IconWorld,
      label: "Public",
      desc: "Visible on your project page",
      color: "text-emerald-400",
    },
    encrypted: {
      icon: IconShieldLock,
      label: "Encrypted",
      desc: "End-to-end encrypted — not even we can read it",
      color: "text-amber-400",
    },
  };

  return (
    <PageShell
      title={project.title}
      subtitle={
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <IconArrowLeft size={14} stroke={1.5} />
          Back to Projects
        </Link>
      }
      action={
        <button
          onClick={() => void handleSave()}
          disabled={dirty.size === 0 || saving}
          className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <IconDeviceFloppy size={14} />
          {saving ? "Saving..." : "Save changes"}
        </button>
      }
    >
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="space-y-6"
      >
        {/* ── Core Fields ──────────────────────────────────────────── */}
        <m.div
          variants={staggerItem}
          className="rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-foreground">Details</h3>

          <EditableField
            label="Title"
            value={form.title}
            onChange={(v) => updateField("title", v)}
            required
            saved={savedFields.has("title")}
          />

          <EditableField
            label="Description"
            value={form.description}
            onChange={(v) => updateField("description", v)}
            multiline
            placeholder="What does this project do? What problem does it solve?"
            saved={savedFields.has("description")}
          />

          <EditableField
            label="Project URL"
            value={form.projectUrl}
            onChange={(v) => updateField("projectUrl", v)}
            placeholder="https://myproject.com"
            type="url"
            saved={savedFields.has("projectUrl")}
          />

          <EditableField
            label="GitHub URL"
            value={form.githubRepoUrl}
            onChange={(v) => updateField("githubRepoUrl", v)}
            placeholder="https://github.com/you/repo"
            type="url"
            icon={
              <IconBrandGithub size={14} className="text-muted-foreground/50" />
            }
            saved={savedFields.has("githubRepoUrl")}
          />

          <EditableField
            label="Cover Image URL"
            value={form.coverImageUrl}
            onChange={(v) => updateField("coverImageUrl", v)}
            placeholder="https://example.com/image.png"
            type="url"
            icon={<IconPhoto size={14} className="text-muted-foreground/50" />}
            saved={savedFields.has("coverImageUrl")}
          />
        </m.div>

        {/* ── Metrics ──────────────────────────────────────────────── */}
        <m.div
          variants={staggerItem}
          className="rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-foreground">
            Impact Metric
          </h3>
          <p className="text-xs text-muted-foreground -mt-2">
            Show a key number on your project page — users, revenue, downloads,
            whatever matters.
          </p>

          <div className="grid grid-cols-2 gap-4">
            <EditableField
              label="Value"
              value={form.metricValue}
              onChange={(v) => updateField("metricValue", v)}
              placeholder="2,847"
              saved={savedFields.has("metricValue")}
            />
            <EditableField
              label="Label"
              value={form.metricLabel}
              onChange={(v) => updateField("metricLabel", v)}
              placeholder="active users"
              saved={savedFields.has("metricLabel")}
            />
          </div>
        </m.div>

        {/* ── Visibility ──────────────────────────────────────────── */}
        <m.div
          variants={staggerItem}
          className="rounded-xl border border-border bg-card p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-foreground">Visibility</h3>

          <div className="grid grid-cols-2 gap-2">
            {(["private", "link", "public", "encrypted"] as const).map(
              (option) => {
                const config = privacyConfig[option];
                const Icon = config.icon;
                const isActive = project.privacy === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => void handlePrivacyChange(option)}
                    className={`flex items-center gap-2.5 rounded-lg border p-3 text-left transition-all ${
                      isActive
                        ? "border-primary/40 bg-primary/[0.08]"
                        : "border-border bg-card hover:border-border-hover"
                    }`}
                  >
                    <Icon
                      size={16}
                      stroke={1.5}
                      className={
                        isActive ? config.color : "text-muted-foreground"
                      }
                    />
                    <div>
                      <p className="text-xs font-medium text-foreground">
                        {config.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground leading-tight">
                        {config.desc}
                      </p>
                    </div>
                  </button>
                );
              },
            )}
          </div>

          {project.privacy !== "public" && (
            <div className="rounded-lg border border-dashed border-primary/20 bg-primary/5 px-4 py-4 space-y-2">
              <div className="flex items-center gap-2">
                <IconRocket size={16} className="text-primary" />
                <p className="text-sm font-medium text-foreground">
                  Ready to show your work?
                </p>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                When you&apos;re ready to go public, this project will appear on
                your project page for anyone to see — employers, collaborators,
                investors.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  href="/dashboard/profile"
                  className="flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/15 transition-colors"
                >
                  <IconSparkles size={12} />
                  Preview your page
                </Link>
              </div>
            </div>
          )}
        </m.div>

        {/* ── Links Preview ────────────────────────────────────────── */}
        {(form.projectUrl || form.githubRepoUrl) && (
          <m.div
            variants={staggerItem}
            className="rounded-xl border border-border bg-card p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-foreground">Links</h3>
            <div className="flex flex-wrap gap-2">
              {form.projectUrl && (
                <a
                  href={form.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-full bg-primary/5 border border-primary/15 px-3 py-1.5 text-xs text-primary/80 hover:text-primary hover:border-primary/30 transition-all"
                >
                  <IconExternalLink size={12} />
                  Visit site
                </a>
              )}
              {form.githubRepoUrl && (
                <a
                  href={form.githubRepoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-full bg-secondary border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-all"
                >
                  <IconBrandGithub size={12} />
                  View on GitHub
                </a>
              )}
            </div>
          </m.div>
        )}

        {/* ── Danger Zone ──────────────────────────────────────────── */}
        <m.div
          variants={staggerItem}
          className="rounded-xl border border-destructive/20 bg-card p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-destructive">
            Danger Zone
          </h3>
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-1.5 rounded-full border border-destructive/20 px-4 py-1.5 text-xs text-destructive hover:bg-destructive/5 transition-colors"
            >
              <IconTrash size={14} />
              Delete this project
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <p className="text-xs text-muted-foreground">Are you sure?</p>
              <button
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="rounded-full bg-destructive px-4 py-1.5 text-xs font-medium text-destructive-foreground hover:brightness-110 transition-all disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Yes, delete"}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="rounded-full border border-border px-4 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </m.div>
      </m.div>
    </PageShell>
  );
}

// ── Editable Field Component ──────────────────────────────────────

function EditableField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  multiline = false,
  required = false,
  icon,
  saved = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  multiline?: boolean;
  required?: boolean;
  icon?: ReactNode;
  saved?: boolean;
}) {
  const inputClasses =
    "w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 transition-colors";

  return (
    <div>
      <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-1.5">
        {icon}
        {label}
        {required && <span className="text-destructive">*</span>}
        {saved && (
          <span className="flex items-center gap-0.5 text-emerald-400 text-[10px]">
            <IconCheck size={10} />
            saved
          </span>
        )}
      </label>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={4}
          className={`${inputClasses} resize-none`}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputClasses}
        />
      )}
    </div>
  );
}
