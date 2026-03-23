"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/accelerator";

const SEEKING_OPTIONS = [
  "internship",
  "job",
  "grant",
  "mentorship",
  "collaboration",
  "event",
  "resource",
] as const;

// ── Helpers ──────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

// ── Section wrapper ──────────────────────────────────────────────────

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-4">
      <p className="text-xs font-mono text-blue-400/70 uppercase tracking-wider">
        {title}
      </p>
      {children}
    </div>
  );
}

// ── Field components ─────────────────────────────────────────────────

function Field({
  label,
  id,
  value,
  onChange,
  placeholder,
  maxLength,
  helpText,
  error,
  onBlur,
  preview,
  type = "text",
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
  helpText?: string;
  error?: string;
  onBlur?: () => void;
  preview?: ReactNode;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="text-xs font-semibold uppercase tracking-wider text-white/55"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? `${id}-error` : helpText ? `${id}-help` : undefined
        }
        className="h-11 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-red-400">
          {error}
        </p>
      )}
      {!error && helpText && (
        <p id={`${id}-help`} className="text-xs text-white/30">
          {helpText}
        </p>
      )}
      {!error && preview}
      {maxLength && (
        <p className="text-[10px] text-white/20 text-right">
          {value.length}/{maxLength}
        </p>
      )}
    </div>
  );
}

function TextareaField({
  label,
  id,
  value,
  onChange,
  placeholder,
  maxLength,
  rows = 3,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="text-xs font-semibold uppercase tracking-wider text-white/55"
      >
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={rows}
        className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 resize-none"
      />
      {maxLength && (
        <p className="text-[10px] text-white/20 text-right">
          {value.length}/{maxLength}
        </p>
      )}
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { user } = useAuthStore();

  // Loading / saving state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  // Form fields — profile
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Form fields — project
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [githubRepoUrl, setGithubRepoUrl] = useState("");

  // Form fields — tags
  const [tagsInput, setTagsInput] = useState("");
  const [seekingTypes, setSeekingTypes] = useState<string[]>([]);

  // Form fields — metrics
  const [metricLabel, setMetricLabel] = useState("");
  const [metricValue, setMetricValue] = useState("");

  // Form fields — social links
  const [twitterUrl, setTwitterUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");

  // Form fields — visibility
  const [profilePublic, setProfilePublic] = useState(true);

  // Handle validation
  const [handleError, setHandleError] = useState("");
  const handleCheckRef = useRef<AbortController | null>(null);

  // ── Populate form from builder ───────────────────────────────────

  const populateForm = useCallback((b: Builder) => {
    setHandle(b.handle ?? "");
    setDisplayName(b.name ?? "");
    setOneLiner(b.oneLiner ?? "");
    setBio(b.bio ?? "");
    setAvatarUrl(b.avatarUrl ?? "");
    setProjectTitle(b.projectTitle ?? "");
    setProjectDescription(b.projectDescription ?? "");
    setProjectUrl(b.projectUrl ?? "");
    setGithubRepoUrl(b.githubRepoUrl ?? "");
    setTagsInput((b.tags ?? []).join(", "));
    setSeekingTypes(b.seekingTypes ?? []);
    setMetricLabel(b.metricLabel ?? "");
    setMetricValue(b.metricValue ?? "");
    setTwitterUrl(b.socialLinks?.twitter ?? "");
    setLinkedinUrl(b.socialLinks?.linkedin ?? "");
    setGithubUrl(b.socialLinks?.github ?? "");
    setWebsiteUrl(b.socialLinks?.website ?? "");
    setProfilePublic(b.profilePublic ?? true);
  }, []);

  // ── Fetch builder on mount ──────────────────────────────────────

  useEffect(() => {
    if (!user) {
      return;
    }
    const controller = new AbortController();

    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }

        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });

        if (!res.ok) {
          toast.error("Failed to load your profile.");
          setLoading(false);
          return;
        }

        const data = (await res.json()) as { builder: Builder | null };
        if (data.builder) {
          setOriginalBuilder(data.builder);
          populateForm(data.builder);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          toast.error("Failed to load your profile.");
        }
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [user, populateForm]);

  // ── Handle uniqueness check on blur ──────────────────────────────

  const checkHandle = useCallback(async () => {
    if (!handle.trim() || handle === originalBuilder?.handle) {
      setHandleError("");
      return;
    }

    // Cancel any in-flight check
    handleCheckRef.current?.abort();
    const controller = new AbortController();
    handleCheckRef.current = controller;

    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }

      // Try a lightweight PUT with just the handle — if 409, it's taken
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ handle: handle.trim() }),
        signal: controller.signal,
      });

      if (res.status === 409) {
        setHandleError("This handle is taken");
      } else if (res.status === 400) {
        const data = (await res.json()) as { error?: string };
        setHandleError(data.error ?? "Invalid handle");
      } else {
        setHandleError("");
        // Refresh builder data since the PUT succeeded
        if (res.ok) {
          const data = (await res.json()) as { builder: Builder };
          if (data.builder) {
            setOriginalBuilder(data.builder);
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setHandleError("");
      }
    }
  }, [handle, originalBuilder?.handle]);

  // ── Save ──────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (handleError) {
      toast.error("Fix the handle error before saving.");
      return;
    }

    setSaving(true);

    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        setSaving(false);
        return;
      }

      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);

      const payload: Record<string, unknown> = {
        handle: handle.trim(),
        name: displayName.trim(),
        oneLiner: oneLiner.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
        projectTitle: projectTitle.trim(),
        projectDescription: projectDescription.trim(),
        projectUrl: projectUrl.trim(),
        githubRepoUrl: githubRepoUrl.trim(),
        tags,
        seekingTypes,
        metricLabel: metricLabel.trim(),
        metricValue: metricValue.trim(),
        socialLinks: {
          twitter: twitterUrl.trim(),
          linkedin: linkedinUrl.trim(),
          github: githubUrl.trim(),
          website: websiteUrl.trim(),
        },
        profilePublic,
      };

      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 409) {
        setHandleError("This handle is taken");
        toast.error("That handle is already taken. Choose another.");
        setSaving(false);
        return;
      }

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? "Failed to save changes.");
        setSaving(false);
        return;
      }

      const data = (await res.json()) as { builder: Builder };
      if (data.builder) {
        setOriginalBuilder(data.builder);
        populateForm(data.builder);
      }
      toast.success("Settings saved.");
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── Loading state ─────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div
          role="status"
          aria-label="Loading settings"
          className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400"
        />
      </div>
    );
  }

  if (!originalBuilder) {
    return (
      <div className="px-6 md:px-12 lg:px-20 py-16 max-w-2xl">
        <p className="text-sm text-white/50">
          No builder profile found.{" "}
          <Link
            href="/dashboard"
            className="text-blue-400 hover:text-blue-300 transition-colors"
          >
            Go to dashboard
          </Link>{" "}
          to create one.
        </p>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────

  return (
    <div className="px-6 md:px-12 lg:px-20 py-10 max-w-2xl space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-white/40">
            Manage your proof page and builder profile.
          </p>
        </div>
        {originalBuilder.handle && (
          <Link
            href={`/b/${originalBuilder.handle}`}
            className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
          >
            View your proof page →
          </Link>
        )}
      </div>

      {/* ── Profile ──────────────────────────────────────────────── */}
      <Section title="Profile">
        <Field
          label="Handle"
          id="settings-handle"
          value={handle}
          onChange={(v) => {
            setHandle(v);
            if (handleError) {
              setHandleError("");
            }
          }}
          onBlur={() => void checkHandle()}
          placeholder="yourhandle"
          error={handleError}
          preview={
            handle.trim() ? (
              <p className="text-xs text-white/30">
                buffaloprojects.com/b/{handle.trim().toLowerCase()}
              </p>
            ) : null
          }
        />
        <Field
          label="Display name"
          id="settings-name"
          value={displayName}
          onChange={setDisplayName}
          placeholder="Jane Doe"
        />
        <Field
          label="One-liner"
          id="settings-oneliner"
          value={oneLiner}
          onChange={setOneLiner}
          placeholder="Building..."
          maxLength={100}
          helpText="Shown on your proof page hero."
        />
        <TextareaField
          label="Bio"
          id="settings-bio"
          value={bio}
          onChange={setBio}
          placeholder="Tell people what you're about..."
          maxLength={500}
          rows={4}
        />
        <Field
          label="Photo URL"
          id="settings-avatar"
          value={avatarUrl}
          onChange={setAvatarUrl}
          placeholder="https://..."
          helpText="Paste a URL to your photo. Avatar upload coming soon."
          type="url"
        />
      </Section>

      {/* ── Project ──────────────────────────────────────────────── */}
      <Section title="Project">
        <Field
          label="Project title"
          id="settings-project-title"
          value={projectTitle}
          onChange={setProjectTitle}
          placeholder="My awesome project"
        />
        <TextareaField
          label="Project description"
          id="settings-project-desc"
          value={projectDescription}
          onChange={setProjectDescription}
          placeholder="What does your project do?"
          maxLength={2000}
          rows={4}
        />
        <Field
          label="Project URL"
          id="settings-project-url"
          value={projectUrl}
          onChange={setProjectUrl}
          placeholder="https://myproject.com"
          helpText="For live site monitoring."
          type="url"
        />
        <Field
          label="GitHub repo URL"
          id="settings-github-repo"
          value={githubRepoUrl}
          onChange={setGithubRepoUrl}
          placeholder="https://github.com/you/repo"
          type="url"
        />
      </Section>

      {/* ── Tags ─────────────────────────────────────────────────── */}
      <Section title="Tags">
        <Field
          label="Tags"
          id="settings-tags"
          value={tagsInput}
          onChange={setTagsInput}
          placeholder="ai, healthcare, saas"
          helpText="Comma-separated, max 10."
        />
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/55">
            What are you looking for?
          </p>
          <div className="flex flex-wrap gap-2">
            {SEEKING_OPTIONS.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() =>
                  setSeekingTypes((prev) =>
                    prev.includes(type)
                      ? prev.filter((t) => t !== type)
                      : prev.length < 7
                        ? [...prev, type]
                        : prev,
                  )
                }
                className={`rounded-full border px-3 py-1.5 text-xs capitalize transition-all ${
                  seekingTypes.includes(type)
                    ? "border-blue-500/40 bg-blue-500/15 text-blue-400"
                    : "border-white/[0.08] bg-white/[0.02] text-white/50 hover:border-white/20"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
          <p className="text-xs text-white/30">
            Select up to 7. These help match you with opportunities.
          </p>
        </div>
      </Section>

      {/* ── Metrics ──────────────────────────────────────────────── */}
      <Section title="Impact Metric">
        <Field
          label="Metric label"
          id="settings-metric-label"
          value={metricLabel}
          onChange={setMetricLabel}
          placeholder="Hours saved"
        />
        <Field
          label="Metric value"
          id="settings-metric-value"
          value={metricValue}
          onChange={setMetricValue}
          placeholder="47/month"
        />
        <p className="text-xs text-white/30">
          One number that shows your impact. Updates your proof page instantly.
        </p>
      </Section>

      {/* ── Social Links ─────────────────────────────────────────── */}
      <Section title="Social Links">
        <Field
          label="Twitter"
          id="settings-twitter"
          value={twitterUrl}
          onChange={setTwitterUrl}
          placeholder="https://twitter.com/you"
          type="url"
        />
        <Field
          label="LinkedIn"
          id="settings-linkedin"
          value={linkedinUrl}
          onChange={setLinkedinUrl}
          placeholder="https://linkedin.com/in/you"
          type="url"
        />
        <Field
          label="GitHub"
          id="settings-github"
          value={githubUrl}
          onChange={setGithubUrl}
          placeholder="https://github.com/you"
          type="url"
        />
        <Field
          label="Website"
          id="settings-website"
          value={websiteUrl}
          onChange={setWebsiteUrl}
          placeholder="https://yoursite.com"
          type="url"
        />
      </Section>

      {/* ── Visibility ───────────────────────────────────────────── */}
      <Section title="Visibility">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white">Profile public</p>
            <p className="text-xs text-white/30">
              When off, your proof page is hidden from the public directory.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profilePublic}
            onClick={() => setProfilePublic(!profilePublic)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 ${
              profilePublic ? "bg-blue-500" : "bg-white/[0.12]"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                profilePublic ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </Section>

      {/* ── Save button ──────────────────────────────────────────── */}
      <div className="flex items-center gap-4 pb-16">
        <button
          onClick={() => void handleSave()}
          disabled={saving || !!handleError}
          className="h-12 rounded-lg bg-blue-500 px-8 text-sm font-semibold text-white hover:brightness-110 transition-all disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
        <Link
          href="/dashboard"
          className="text-sm text-white/40 hover:text-white/60 transition-colors"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
