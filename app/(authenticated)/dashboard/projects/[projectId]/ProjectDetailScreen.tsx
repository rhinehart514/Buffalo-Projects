"use client";

import {
  IconArrowLeft,
  IconBrandGithub,
  IconCheck,
  IconChartBar,
  IconDeviceFloppy,
  IconExternalLink,
  IconHistory,
  IconLock,
  IconPhoto,
  IconRocket,
  IconSettings,
  IconShare,
  IconShieldLock,
  IconTrash,
  IconWorld,
} from "@tabler/icons-react";
import { m, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { getIdToken } from "@/lib/getIdToken";
import type { Project, ProjectPrivacy, WorkEntry } from "@/types/accelerator";

type Tab = "overview" | "activity" | "insights" | "settings";
type FieldKey =
  | "title"
  | "description"
  | "projectUrl"
  | "githubRepoUrl"
  | "metricLabel"
  | "metricValue"
  | "coverImageUrl";

const TABS: { key: Tab; label: string; icon: typeof IconSettings }[] = [
  { key: "overview", label: "Overview", icon: IconRocket },
  { key: "activity", label: "Activity", icon: IconHistory },
  { key: "insights", label: "Insights", icon: IconChartBar },
  { key: "settings", label: "Settings", icon: IconSettings },
];

// ── Glass Card ──────────────────────────────────────────────────────

function GlassCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${className}`}
      style={{
        background: "rgba(255,255,255,0.024)",
        borderColor: "rgba(255,255,255,0.063)",
        backdropFilter: "blur(56px)",
        WebkitBackdropFilter: "blur(56px)",
      }}
    >
      {children}
    </div>
  );
}

// ── Tab Button ──────────────────────────────────────────────────────

function TabButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: typeof IconSettings;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
        active
          ? "bg-[#3B82F6] text-white shadow-[0_0_20px_rgba(59,130,246,0.25)]"
          : "text-[#8B8FA5] hover:text-[#EAEDF3] hover:bg-[rgba(255,255,255,0.04)]"
      }`}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}

// ── Privacy Option ──────────────────────────────────────────────────

function PrivacyOption({
  option,
  active,
  onClick,
}: {
  option: {
    key: ProjectPrivacy;
    icon: typeof IconLock;
    label: string;
    desc: string;
    color: string;
  };
  active: boolean;
  onClick: () => void;
}) {
  const Icon = option.icon;
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
        active
          ? "border-[#3B82F6]/40 bg-[#3B82F6]/[0.08]"
          : "border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] hover:border-[rgba(255,255,255,0.1)]"
      }`}
    >
      <Icon size={18} className={active ? option.color : "text-[#5C6078]"} />
      <div>
        <p className="text-sm font-medium text-[#EAEDF3]">{option.label}</p>
        <p className="text-[11px] text-[#5C6078] leading-tight">
          {option.desc}
        </p>
      </div>
    </button>
  );
}

// ── Editable Field ──────────────────────────────────────────────────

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
  const inputStyles = {
    background: "rgba(255,255,255,0.02)",
    borderColor: "rgba(255,255,255,0.08)",
  };

  return (
    <div>
      <label className="flex items-center gap-2 text-xs font-medium text-[#8B8FA5] mb-2">
        {icon}
        {label}
        {required && <span className="text-red-400">*</span>}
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
          className="w-full rounded-xl border px-4 py-3 text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none resize-none transition-colors focus:border-[#3B82F6]/40"
          style={inputStyles}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-11 rounded-xl border px-4 text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[#3B82F6]/40"
          style={inputStyles}
        />
      )}
    </div>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function ProjectDetailScreen() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedFields, setSavedFields] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  const [form, setForm] = useState({
    title: "",
    description: "",
    projectUrl: "",
    githubRepoUrl: "",
    metricLabel: "",
    metricValue: "",
    coverImageUrl: "",
  });

  const [dirty, setDirty] = useState<Set<string>>(new Set());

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
        console.error("Failed to load:", err);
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
      console.error("Failed to save:", err);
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
      console.error("Failed to delete:", err);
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
        console.error("Failed to update:", err);
        toast.error("Failed to update visibility");
      }
    },
    [project, projectId],
  );

  if (loading) {
    return (
      <div className="min-h-screen relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
          }}
        />
        <div className="relative z-10 max-w-4xl mx-auto px-6 py-12">
          <div
            className="h-48 rounded-2xl animate-pulse mb-6"
            style={{ background: "rgba(255,255,255,0.03)" }}
          />
          <div
            className="h-12 w-96 rounded-xl animate-pulse mb-4"
            style={{ background: "rgba(255,255,255,0.03)" }}
          />
          <div
            className="h-64 rounded-2xl animate-pulse"
            style={{ background: "rgba(255,255,255,0.03)" }}
          />
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-[#080C16] flex items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-xl font-bold text-[#EAEDF3]">
            Project not found
          </h1>
          <Link
            href="/dashboard/projects"
            className="mt-4 inline-block text-sm text-[#3B82F6]"
          >
            Back to Projects
          </Link>
        </div>
      </div>
    );
  }

  const privacyOptions: {
    key: ProjectPrivacy;
    icon: typeof IconLock;
    label: string;
    desc: string;
    color: string;
  }[] = [
    {
      key: "private",
      icon: IconLock,
      label: "Private",
      desc: "Only you",
      color: "text-[#8B8FA5]",
    },
    {
      key: "link",
      icon: IconShare,
      label: "Shared",
      desc: "Anyone with link",
      color: "text-blue-400",
    },
    {
      key: "public",
      icon: IconWorld,
      label: "Public",
      desc: "On your page",
      color: "text-emerald-400",
    },
    {
      key: "encrypted",
      icon: IconShieldLock,
      label: "Encrypted",
      desc: "E2E encrypted",
      color: "text-amber-400",
    },
  ];

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
        }}
      />

      {/* Radial glows */}
      <div
        className="absolute w-[700px] h-[400px] rounded-full opacity-50 pointer-events-none"
        style={{
          left: 100,
          top: -50,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.1) 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute w-[500px] h-[350px] rounded-full opacity-30 pointer-events-none"
        style={{
          right: -100,
          top: 400,
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.07) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-8 md:px-8 md:py-12">
        {/* Back link */}
        <m.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="mb-6"
        >
          <Link
            href="/dashboard/projects"
            className="inline-flex items-center gap-1.5 text-sm text-[#5C6078] hover:text-[#EAEDF3] transition-colors"
          >
            <IconArrowLeft size={16} />
            Projects
          </Link>
        </m.div>

        {/* Hero Section */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          {form.coverImageUrl ? (
            <div
              className="h-48 md:h-56 rounded-2xl bg-cover bg-center mb-6"
              style={{
                backgroundImage: `url(${form.coverImageUrl})`,
              }}
            />
          ) : (
            <div
              className="h-32 rounded-2xl mb-6 flex items-center justify-center"
              style={{
                background:
                  "linear-gradient(135deg, rgba(59,130,246,0.1) 0%, rgba(99,102,241,0.05) 100%)",
                border: "1px dashed rgba(255,255,255,0.1)",
              }}
            >
              <IconPhoto size={32} className="text-[#5C6078]" />
            </div>
          )}

          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-[#EAEDF3] tracking-tight">
                {project.title}
              </h1>
              {project.description && (
                <p className="mt-2 text-sm text-[#8B8FA5] max-w-xl">
                  {project.description}
                </p>
              )}

              {/* Quick links */}
              {(form.projectUrl || form.githubRepoUrl) && (
                <div className="flex items-center gap-3 mt-4">
                  {form.projectUrl && (
                    <a
                      href={form.projectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#3B82F6] hover:text-[#3B82F6]/80 transition-colors"
                    >
                      <IconExternalLink size={14} />
                      Visit site
                    </a>
                  )}
                  {form.githubRepoUrl && (
                    <a
                      href={form.githubRepoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#8B8FA5] hover:text-[#EAEDF3] transition-colors"
                    >
                      <IconBrandGithub size={14} />
                      View code
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Save button */}
            <button
              onClick={() => void handleSave()}
              disabled={dirty.size === 0 || saving}
              className="shrink-0 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3B82F6] text-sm font-medium text-white disabled:opacity-30 transition-opacity"
            >
              <IconDeviceFloppy size={16} />
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </m.div>

        {/* Tab Strip */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex items-center gap-2 mb-8 overflow-x-auto pb-2"
        >
          {TABS.map((tab) => (
            <TabButton
              key={tab.key}
              active={activeTab === tab.key}
              icon={tab.icon}
              label={tab.label}
              onClick={() => setActiveTab(tab.key)}
            />
          ))}
        </m.div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          {activeTab === "overview" && (
            <m.div
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid md:grid-cols-2 gap-6"
            >
              {/* Left Column */}
              <div className="space-y-6">
                <GlassCard>
                  <h3 className="text-sm font-semibold text-[#EAEDF3] mb-4">
                    Details
                  </h3>
                  <div className="space-y-4">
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
                      placeholder="What does this project do?"
                      saved={savedFields.has("description")}
                    />
                  </div>
                </GlassCard>

                <GlassCard>
                  <h3 className="text-sm font-semibold text-[#EAEDF3] mb-4">
                    Links
                  </h3>
                  <div className="space-y-4">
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
                        <IconBrandGithub size={12} className="text-[#5C6078]" />
                      }
                      saved={savedFields.has("githubRepoUrl")}
                    />
                    <EditableField
                      label="Cover Image URL"
                      value={form.coverImageUrl}
                      onChange={(v) => updateField("coverImageUrl", v)}
                      placeholder="https://example.com/image.png"
                      type="url"
                      icon={<IconPhoto size={12} className="text-[#5C6078]" />}
                      saved={savedFields.has("coverImageUrl")}
                    />
                  </div>
                </GlassCard>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                <GlassCard>
                  <h3 className="text-sm font-semibold text-[#EAEDF3] mb-3">
                    Impact Metric
                  </h3>
                  <p className="text-xs text-[#5C6078] mb-4">
                    Show a key number on your project page.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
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
                </GlassCard>

                <GlassCard>
                  <h3 className="text-sm font-semibold text-[#EAEDF3] mb-4">
                    Visibility
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {privacyOptions.map((option) => (
                      <PrivacyOption
                        key={option.key}
                        option={option}
                        active={project.privacy === option.key}
                        onClick={() => void handlePrivacyChange(option.key)}
                      />
                    ))}
                  </div>
                </GlassCard>
              </div>
            </m.div>
          )}

          {activeTab === "activity" && (
            <m.div
              key="activity"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <ProjectWorkLog projectId={projectId} />
            </m.div>
          )}

          {activeTab === "insights" && (
            <m.div
              key="insights"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <GlassCard className="text-center py-12">
                <IconChartBar
                  size={32}
                  className="mx-auto text-[#5C6078] mb-3"
                />
                <p className="text-sm text-[#8B8FA5]">Insights coming soon</p>
                <p className="text-xs text-[#5C6078] mt-1">
                  Track views, clicks, and engagement
                </p>
              </GlassCard>
            </m.div>
          )}

          {activeTab === "settings" && (
            <m.div
              key="settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <GlassCard className="border-red-500/20">
                <h3 className="text-sm font-semibold text-red-400 mb-3">
                  Danger Zone
                </h3>
                {!confirmDelete ? (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-500/20 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <IconTrash size={16} />
                    Delete this project
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <p className="text-sm text-[#8B8FA5]">Are you sure?</p>
                    <button
                      onClick={() => void handleDelete()}
                      disabled={deleting}
                      className="px-4 py-2 rounded-xl bg-red-500 text-sm font-medium text-white disabled:opacity-50"
                    >
                      {deleting ? "Deleting..." : "Yes, delete"}
                    </button>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      className="px-4 py-2 rounded-xl border border-[rgba(255,255,255,0.1)] text-sm text-[#8B8FA5]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </GlassCard>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Project Work Log ────────────────────────────────────────────────

function ProjectWorkLog({ projectId }: { projectId: string }) {
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }

        const res = await fetch(
          `/api/builder/work-entries?projectId=${projectId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );

        if (res.ok) {
          const data = (await res.json()) as { entries: WorkEntry[] };
          setEntries(data.entries ?? []);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Failed to fetch work entries:", err);
        }
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [projectId]);

  const handleSubmit = useCallback(async () => {
    const title = input.trim();
    if (!title) {
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }

      const res = await fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title, projectId }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(err?.error ?? "Could not log entry");
        return;
      }

      const data = (await res.json()) as { entry: WorkEntry };
      setEntries((prev) => [data.entry, ...prev]);
      setInput("");
      toast.success("Logged");
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }, [input, projectId]);

  const handleToggleVisibility = useCallback(
    async (entryId: string, currentVisibility: string) => {
      const newVisibility =
        currentVisibility === "public" ? "private" : "public";

      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId ? { ...e, visibility: newVisibility } : e,
        ),
      );

      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }

        const res = await fetch(`/api/builder/work-entries/${entryId}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ visibility: newVisibility }),
        });

        if (!res.ok) {
          setEntries((prev) =>
            prev.map((e) =>
              e.id === entryId
                ? {
                    ...e,
                    visibility: currentVisibility as "public" | "private",
                  }
                : e,
            ),
          );
          toast.error("Could not update visibility");
        }
      } catch {
        setEntries((prev) =>
          prev.map((e) =>
            e.id === entryId
              ? { ...e, visibility: currentVisibility as "public" | "private" }
              : e,
          ),
        );
      }
    },
    [],
  );

  const formatTime = (date: Date | string) => {
    const d = new Date(date);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) {
      return "just now";
    }
    if (mins < 60) {
      return `${mins}m ago`;
    }
    const hours = Math.floor(mins / 60);
    if (hours < 24) {
      return `${hours}h ago`;
    }
    const days = Math.floor(hours / 24);
    if (days < 7) {
      return `${days}d ago`;
    }
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  return (
    <GlassCard>
      <h3 className="text-sm font-semibold text-[#EAEDF3] mb-4">Work Log</h3>

      {/* Check-in input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="flex gap-2 mb-6"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="What did you ship today?"
          disabled={submitting}
          className="flex-1 h-11 rounded-xl border px-4 text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[#3B82F6]/40 disabled:opacity-50"
          style={{
            background: "rgba(255,255,255,0.02)",
            borderColor: "rgba(255,255,255,0.08)",
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || submitting}
          className="shrink-0 h-11 px-5 rounded-xl bg-[#3B82F6] text-sm font-medium text-white disabled:opacity-30"
        >
          {submitting ? "..." : "Log it"}
        </button>
      </form>

      {/* Entries */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-12 rounded-xl animate-pulse"
              style={{ background: "rgba(255,255,255,0.03)" }}
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="text-sm text-[#5C6078] text-center py-8">
          No entries yet. Log your first shipment above.
        </p>
      ) : (
        <div className="space-y-1">
          {entries.slice(0, 20).map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-3 py-3 px-2 rounded-xl hover:bg-[rgba(255,255,255,0.02)] transition-colors group"
            >
              <button
                onClick={() =>
                  void handleToggleVisibility(entry.id, entry.visibility)
                }
                className="shrink-0 text-[#5C6078] hover:text-[#EAEDF3] transition-colors"
              >
                {entry.visibility === "public" ? (
                  <IconWorld size={14} />
                ) : (
                  <IconLock size={14} />
                )}
              </button>

              <p className="flex-1 text-sm text-[#EAEDF3] truncate">
                {entry.title}
              </p>

              <span className="shrink-0 text-[11px] font-mono text-[#5C6078]">
                {formatTime(entry.createdAt)}
              </span>
            </div>
          ))}
          {entries.length > 20 && (
            <Link
              href="/dashboard/log"
              className="block text-center text-xs text-[#3B82F6] pt-3"
            >
              View all {entries.length} entries &rarr;
            </Link>
          )}
        </div>
      )}
    </GlassCard>
  );
}
