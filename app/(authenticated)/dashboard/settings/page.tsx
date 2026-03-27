"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/page-shell";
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 space-y-5 hover:border-foreground/10 transition-colors">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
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
        className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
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
        className="h-11 w-full rounded-lg border border-border bg-input px-4 text-sm text-foreground placeholder:text-foreground/30 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
      {!error && helpText && (
        <p id={`${id}-help`} className="text-xs text-foreground/30">
          {helpText}
        </p>
      )}
      {!error && preview}
      {maxLength && (
        <p className="text-[10px] text-foreground/20 text-right">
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
        className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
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
        className="w-full rounded-lg border border-border bg-input px-4 py-3 text-sm text-foreground placeholder:text-foreground/30 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none"
      />
      {maxLength && (
        <p className="text-[10px] text-foreground/20 text-right">
          {value.length}/{maxLength}
        </p>
      )}
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { user } = useAuthStore();
  const searchParams = useSearchParams();

  // Show GitHub OAuth callback feedback
  useEffect(() => {
    const github = searchParams.get("github");
    if (github === "connected") {
      toast.success("GitHub connected! Your tags and activity will auto-sync.");
    } else if (github === "error") {
      const reason = searchParams.get("reason") || "unknown";
      toast.error(`GitHub connection failed: ${reason.replace(/_/g, " ")}`);
    }
  }, [searchParams]);

  // Loading / saving state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  // Vouch state
  const [vouchUrl, setVouchUrl] = useState("");
  const [vouchGenerating, setVouchGenerating] = useState(false);
  const [vouches, setVouches] = useState<
    { authorName: string; authorRole: string; text: string }[]
  >([]);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [generatingApiKey, setGeneratingApiKey] = useState(false);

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

        // Fetch vouches in parallel
        const vouchRes = await fetch("/api/builder/testimonials", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (vouchRes.ok) {
          const vouchData = (await vouchRes.json()) as {
            vouches: { authorName: string; authorRole: string; text: string }[];
          };
          setVouches(vouchData.vouches ?? []);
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

  // ── Generate vouch link ────────────────────────────────────────────

  const generateVouchLink = async () => {
    setVouchGenerating(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        setVouchGenerating(false);
        return;
      }

      const res = await fetch("/api/builder/testimonial", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        toast.error("Failed to generate vouch link.");
        setVouchGenerating(false);
        return;
      }

      const data = (await res.json()) as { url: string };
      const fullUrl = `${window.location.origin}${data.url}`;
      setVouchUrl(fullUrl);
      toast.success("Vouch link generated.");
    } catch (err) {
      console.error("Failed to builder/testimonial:", err);
      toast.error("Something went wrong.");
    } finally {
      setVouchGenerating(false);
    }
  };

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
    } catch (err) {
      console.error("Failed to res:", err);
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
          className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary"
        />
      </div>
    );
  }

  if (!originalBuilder) {
    return (
      <PageShell title="Settings" maxWidth="2xl">
        <p className="text-sm text-muted-foreground">
          No builder profile found.{" "}
          <Link
            href="/dashboard"
            className="text-primary hover:text-primary transition-colors"
          >
            Go to dashboard
          </Link>{" "}
          to create one.
        </p>
      </PageShell>
    );
  }

  // ── Render ────────────────────────────────────────────────────────

  return (
    <PageShell
      title="Settings"
      subtitle="Manage your project page and builder profile."
      action={
        originalBuilder.handle ? (
          <Link
            href={`/b/${originalBuilder.handle}`}
            className="text-sm text-primary hover:text-primary transition-colors no-underline"
          >
            View project page →
          </Link>
        ) : undefined
      }
      maxWidth="2xl"
    >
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
              <p className="text-xs text-foreground/30">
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
          helpText="Shown on your project page hero."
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
          helpText="Paste a URL to your photo."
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
        {originalBuilder?.githubUsername ? (
          <p className="text-xs text-success mt-1">
            ✓ Connected as {originalBuilder.githubUsername} — tags and activity
            auto-sync from GitHub
          </p>
        ) : (
          <div className="mt-3 rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground mb-3">
              Connect GitHub to auto-detect your tech stack, sync activity, and
              keep your project page fresh.
            </p>
            <a
              href="/api/github/connect"
              className="inline-flex items-center gap-2 rounded-full bg-secondary border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
            >
              <svg
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="currentColor"
              >
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              Connect GitHub
            </a>
          </div>
        )}
      </Section>

      {/* ── Tags ─────────────────────────────────────────────────── */}
      <Section title="Tags">
        <div className="space-y-1.5">
          <label
            htmlFor="settings-tag-input"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Tags
          </label>
          {/* Current tags as removable chips */}
          {(() => {
            const currentTags = tagsInput
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean);
            return currentTags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {currentTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => {
                        const updated = currentTags
                          .filter((t) => t !== tag)
                          .join(", ");
                        setTagsInput(updated);
                      }}
                      className="ml-0.5 text-primary/60 hover:text-primary transition-colors"
                      aria-label={`Remove tag ${tag}`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            ) : null;
          })()}
          {/* Add tag input */}
          <div className="flex gap-2">
            <input
              id="settings-tag-input"
              type="text"
              placeholder="Type a tag and press Add"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const input = e.currentTarget;
                  const newTag = input.value.trim().toLowerCase();
                  if (!newTag) {
                    return;
                  }
                  const currentTags = tagsInput
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean);
                  if (currentTags.length >= 10) {
                    toast.error("Maximum 10 tags allowed.");
                    return;
                  }
                  if (currentTags.includes(newTag)) {
                    toast.error("Tag already added.");
                    return;
                  }
                  setTagsInput([...currentTags, newTag].join(", "));
                  input.value = "";
                }
              }}
              className="h-11 flex-1 rounded-lg border border-border bg-input px-4 text-sm text-foreground placeholder:text-foreground/30 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
            <button
              type="button"
              onClick={() => {
                const input = document.getElementById(
                  "settings-tag-input",
                ) as HTMLInputElement | null;
                if (!input) {
                  return;
                }
                const newTag = input.value.trim().toLowerCase();
                if (!newTag) {
                  return;
                }
                const currentTags = tagsInput
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean);
                if (currentTags.length >= 10) {
                  toast.error("Maximum 10 tags allowed.");
                  return;
                }
                if (currentTags.includes(newTag)) {
                  toast.error("Tag already added.");
                  return;
                }
                setTagsInput([...currentTags, newTag].join(", "));
                input.value = "";
                input.focus();
              }}
              className="h-11 rounded-lg border border-border bg-input px-4 text-xs font-medium text-muted-foreground hover:text-foreground/80 transition-colors"
            >
              Add
            </button>
          </div>
          <p className="text-xs text-foreground/30">
            Max 10. Used for opportunity matching.
          </p>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-border-hover"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
          <p className="text-xs text-foreground/30">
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
        <p className="text-xs text-foreground/30">
          One number that shows your impact. Updates your project page
          instantly.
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
            <p className="text-sm text-foreground">Profile public</p>
            <p className="text-xs text-foreground/30">
              When off, your project page is hidden from the public directory.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profilePublic}
            onClick={() => setProfilePublic(!profilePublic)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
              profilePublic ? "bg-primary" : "bg-secondary"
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

      {/* ── API Key (MCP / External Integrations) ─────────────────── */}
      <Section title="API Key">
        <p className="text-sm text-muted-foreground">
          Use your API key to connect external tools like the{" "}
          <Link
            href="/dashboard/tools"
            className="text-primary hover:text-primary/80 transition-colors"
          >
            Claude Code MCP server
          </Link>
          .
        </p>

        {apiKey ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-primary/20 bg-primary/[0.03] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-primary/70 mb-2">
                Your API Key (shown once)
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 font-mono text-sm text-foreground break-all select-all bg-card rounded px-2 py-1.5 border border-border">
                  {apiKey}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(apiKey);
                    toast.success("API key copied");
                  }}
                  className="shrink-0 rounded-lg bg-primary/10 border border-primary/20 px-3 py-1.5 text-xs text-primary hover:bg-primary/20 transition-colors"
                >
                  Copy
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-2">
                Save this key now — it won&apos;t be shown again. If you lose
                it, you can generate a new one.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {originalBuilder.hasApiKey && (
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-emerald-400" />
                <p className="text-sm text-foreground">API key configured</p>
              </div>
            )}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    setGeneratingApiKey(true);
                    try {
                      const token = await getIdToken();
                      if (!token) {
                        toast.error("Sign in required");
                        return;
                      }
                      const res = await fetch("/api/builder/api-key", {
                        method: "POST",
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      if (!res.ok) {
                        const err = (await res.json().catch(() => null)) as {
                          error?: string;
                        } | null;
                        toast.error(err?.error ?? "Failed to generate API key");
                        return;
                      }
                      const data = (await res.json()) as { apiKey: string };
                      setApiKey(data.apiKey);
                      toast.success("API key generated");
                    } catch {
                      toast.error("Failed to generate API key");
                    } finally {
                      setGeneratingApiKey(false);
                    }
                  })();
                }}
                disabled={generatingApiKey}
                className="rounded-lg bg-primary/10 border border-primary/20 px-4 py-2 text-xs font-medium text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
              >
                {generatingApiKey
                  ? "Generating..."
                  : originalBuilder.hasApiKey
                    ? "Regenerate key"
                    : "Generate API key"}
              </button>
              {originalBuilder.hasApiKey && (
                <p className="text-[10px] text-muted-foreground">
                  Regenerating will invalidate the current key.
                </p>
              )}
            </div>
          </div>
        )}
      </Section>

      {/* ── Embed Badge ───────────────────────────────────────────── */}
      {originalBuilder.handle && (
        <Section title="Share Your Badge">
          <p className="text-sm text-muted-foreground">
            Add this badge to your GitHub README, personal site, or LinkedIn to
            show you are a Buffalo Builder.
          </p>

          {/* Preview */}
          <div className="pt-2">
            <img
              src={`/api/badge/${originalBuilder.handle}`}
              alt="Buffalo Builder badge"
              width={280}
              height={32}
            />
          </div>

          {/* Markdown snippet */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Markdown (GitHub README)
            </p>
            <div className="rounded-lg border border-border bg-card p-4">
              <code className="block font-mono text-xs text-foreground/70 break-all select-all">
                {`[![Buffalo Builder](https://buffaloprojects.com/api/badge/${originalBuilder.handle})](https://buffaloprojects.com/b/${originalBuilder.handle})`}
              </code>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(
                  `[![Buffalo Builder](https://buffaloprojects.com/api/badge/${originalBuilder.handle})](https://buffaloprojects.com/b/${originalBuilder.handle})`,
                );
                toast.success("Markdown copied to clipboard.");
              }}
              className="rounded-lg border border-border bg-input px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground/80 transition-colors"
            >
              Copy Markdown
            </button>
          </div>

          {/* HTML snippet */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              HTML (websites)
            </p>
            <div className="rounded-lg border border-border bg-card p-4">
              <code className="block font-mono text-xs text-foreground/70 break-all select-all">
                {`<a href="https://buffaloprojects.com/b/${originalBuilder.handle}"><img src="https://buffaloprojects.com/api/badge/${originalBuilder.handle}" alt="Buffalo Builder" /></a>`}
              </code>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(
                  `<a href="https://buffaloprojects.com/b/${originalBuilder.handle}"><img src="https://buffaloprojects.com/api/badge/${originalBuilder.handle}" alt="Buffalo Builder" /></a>`,
                );
                toast.success("HTML copied to clipboard.");
              }}
              className="rounded-lg border border-border bg-input px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground/80 transition-colors"
            >
              Copy HTML
            </button>
          </div>
        </Section>
      )}

      {/* ── Built with Buffalo Badge (for live sites) ───────────────── */}
      {originalBuilder.handle && (
        <Section title="Built with Buffalo">
          <p className="text-sm text-muted-foreground">
            Add this badge to your live project&apos;s footer or about page.
            Creates a backlink from your deployed site to your project page.
          </p>

          {/* Preview */}
          <div className="pt-2">
            <img
              src={`/api/badge/built-with/${originalBuilder.handle}`}
              alt="Built with Buffalo Projects"
              width={220}
              height={28}
            />
          </div>

          {/* HTML snippet */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              HTML (for your live site)
            </p>
            <div className="rounded-lg border border-border bg-card p-4">
              <code className="block font-mono text-xs text-foreground/70 break-all select-all">
                {`<a href="https://buffaloprojects.com/b/${originalBuilder.handle}" target="_blank"><img src="https://buffaloprojects.com/api/badge/built-with/${originalBuilder.handle}" alt="Built with Buffalo Projects" /></a>`}
              </code>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(
                  `<a href="https://buffaloprojects.com/b/${originalBuilder.handle}" target="_blank"><img src="https://buffaloprojects.com/api/badge/built-with/${originalBuilder.handle}" alt="Built with Buffalo Projects" /></a>`,
                );
                toast.success("HTML copied to clipboard.");
              }}
              className="rounded-lg border border-border bg-input px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground/80 transition-colors"
            >
              Copy HTML
            </button>
          </div>
        </Section>
      )}

      {/* ── Vouches ────────────────────────────────────────────── */}
      <Section title="Get Vouches">
        <p className="text-sm text-muted-foreground">
          Share a link with someone who can vouch for your work. Their vouch
          will appear on your project page.
        </p>

        {/* Generate / display vouch link */}
        <div className="space-y-3">
          {vouchUrl ? (
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-lg border border-border bg-card px-4 py-2.5">
                <code className="block font-mono text-xs text-foreground/70 break-all select-all">
                  {vouchUrl}
                </code>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(vouchUrl);
                  toast.success("Vouch link copied.");
                }}
                className="shrink-0 rounded-lg border border-border bg-input px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground/80 transition-colors"
              >
                Copy
              </button>
            </div>
          ) : null}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void generateVouchLink()}
              disabled={vouchGenerating}
              className="rounded-lg border border-border bg-input px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground/80 transition-colors disabled:opacity-50"
            >
              {vouchGenerating
                ? "Generating..."
                : vouchUrl
                  ? "Generate new link"
                  : "Generate vouch link"}
            </button>
          </div>
        </div>

        {/* Existing vouches */}
        {vouches.length > 0 && (
          <div className="space-y-2 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Your vouches ({vouches.length})
            </p>
            {vouches.map((v, i) => (
              <div
                key={i}
                className="rounded-lg border border-border bg-card px-4 py-3"
              >
                <p className="text-sm italic text-muted-foreground">
                  &ldquo;{v.text}&rdquo;
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  &mdash; {v.authorName}, {v.authorRole}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* ── Save button ──────────────────────────────────────────── */}
      <div className="flex items-center gap-4 pb-16">
        <button
          onClick={() => void handleSave()}
          disabled={saving || !!handleError}
          className="h-12 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:bg-primary-hover transition-all disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
      </div>
    </PageShell>
  );
}
