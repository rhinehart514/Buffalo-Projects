"use client";

import { IconCheck, IconCopy, IconDeviceFloppy } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

import { DashboardProofCard } from "../components/DashboardProofCard";
import { DashboardViewsCard } from "../components/DashboardViewsCard";
import { PageStrengthBreakdown } from "../components/PageStrengthBreakdown";
import { PageStrengthIndicator } from "../components/PageStrengthIndicator";
import { PrivacyControl } from "../components/PrivacyControl";
import { SectionCustomizer } from "../components/SectionCustomizer";
import { ShareCard } from "../components/ShareCard";

import { useProfileData } from "./hooks/useProfileData";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { resolvePrivacy } from "@/lib/privacy";
import type { Builder, ProjectPrivacy } from "@/types/accelerator";
import { calculatePageStrength } from "@/utils/pageStrength";

// ── API helper ──────────────────────────────────────────────────────

async function saveBuilderFields(
  updates: Record<string, unknown>,
): Promise<Builder | null> {
  const idToken = await getIdToken();
  if (!idToken) {
    return null;
  }

  const res = await fetch("/api/builder", {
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
    throw new Error(err?.error ?? "Failed to save");
  }

  const data = (await res.json()) as { builder: Builder };
  return data.builder;
}

// ── Main Screen ──────────────────────────────────────────────────────

export function ProfileScreen() {
  const {
    builder,
    projects,
    milestones,
    vouches,
    workEntries,
    loading,
    error,
  } = useProfileData();

  const [currentPrivacy, setCurrentPrivacy] =
    useState<ProjectPrivacy>("private");
  const [privacyInitialized, setPrivacyInitialized] = useState(false);

  // Sync privacy state once builder loads
  if (builder && !privacyInitialized) {
    setCurrentPrivacy(resolvePrivacy(builder.privacy, builder.profilePublic));
    setPrivacyInitialized(true);
  }

  const handleSectionOrderSave = useCallback((order: string[]) => {
    void saveBuilderFields({ sectionOrder: order }).catch(() => {
      toast.error("Failed to save layout");
    });
  }, []);

  const handlePrivacyChange = useCallback((privacy: ProjectPrivacy) => {
    setCurrentPrivacy(privacy);
    void saveBuilderFields({
      privacy,
      profilePublic: privacy === "public",
    }).catch(() => {
      toast.error("Failed to update privacy setting");
    });
  }, []);

  // Loading skeleton
  if (loading) {
    return (
      <PageShell
        title="Profile"
        subtitle="Manage your project page, privacy, and sharing."
      >
        <div className="space-y-6">
          <div className="h-48 animate-pulse rounded-xl bg-input" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="h-24 animate-pulse rounded-xl bg-input" />
            <div className="h-24 animate-pulse rounded-xl bg-input" />
          </div>
          <div className="h-40 animate-pulse rounded-xl bg-input" />
        </div>
      </PageShell>
    );
  }

  // Error state
  if (error || !builder) {
    return (
      <PageShell
        title="Profile"
        subtitle="Manage your project page, privacy, and sharing."
      >
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {error ?? "Could not load your profile."}
          </p>
          <Link
            href="/dashboard"
            className="text-sm text-primary hover:text-primary/80 transition-colors mt-2 inline-block"
          >
            Back to Dashboard
          </Link>
        </div>
      </PageShell>
    );
  }

  const strengthResult = calculatePageStrength(
    { ...builder, privacy: currentPrivacy },
    projects,
    milestones,
    vouches,
    workEntries,
  );

  const badgeMarkdown = builder.handle
    ? `[![Buffalo Projects](https://buffaloprojects.com/api/badge/${builder.handle})](https://buffaloprojects.com/b/${builder.handle})`
    : "";

  return (
    <PageShell
      title="Your Project Page"
      subtitle={
        builder.handle ? (
          <span className="font-mono text-xs">
            buffaloprojects.com/b/{builder.handle}
          </span>
        ) : (
          <span>
            Set up your project page handle to get started.{" "}
            <Link
              href="/dashboard/settings"
              className="text-primary hover:text-primary/80 transition-colors no-underline"
            >
              Set up your handle &rarr;
            </Link>
          </span>
        )
      }
      action={
        builder.handle ? (
          <a
            href={`/b/${builder.handle}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary hover:text-primary/80 transition-colors no-underline"
          >
            Preview &rarr;
          </a>
        ) : undefined
      }
    >
      <m.div variants={dashboardStagger} initial="initial" animate="animate">
        {/* ── Profile Editor ─────────────────────────────────────── */}
        <m.div variants={staggerItem}>
          <ProfileEditor builder={builder} />
        </m.div>

        {/* ── Project page preview card ─────────────────────────── */}
        <m.div variants={staggerItem} className="mt-6">
          <DashboardProofCard builder={builder} />
        </m.div>

        {/* Privacy + Page Strength row */}
        <m.div
          variants={staggerItem}
          className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6"
        >
          <div className="space-y-3">
            <PrivacyControl
              currentPrivacy={currentPrivacy}
              handle={builder.handle}
              onPrivacyChange={handlePrivacyChange}
            />
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <PageStrengthIndicator
              score={strengthResult.score}
              nextAction={strengthResult.nextAction}
            />
          </div>
        </m.div>

        {/* Section Customizer */}
        <m.div variants={staggerItem} className="mt-6">
          <SectionCustomizer
            initialOrder={builder.sectionOrder}
            onSave={handleSectionOrderSave}
          />
        </m.div>

        {/* Page Strength Breakdown */}
        <m.div variants={staggerItem} className="mt-6">
          <PageStrengthBreakdown result={strengthResult} />
        </m.div>

        {/* Views card */}
        <m.div variants={staggerItem} className="mt-6">
          <DashboardViewsCard handle={builder.handle} />
        </m.div>

        {/* Share Card */}
        <m.div variants={staggerItem} className="mt-6">
          <ShareCard
            handle={builder.handle}
            views={builder.profileViews ?? 0}
          />
        </m.div>

        {/* Badge Embed */}
        {builder.handle && (
          <m.div variants={staggerItem} className="mt-6">
            <BadgeEmbed markdown={badgeMarkdown} />
          </m.div>
        )}
      </m.div>
    </PageShell>
  );
}

// ── Profile Editor ────────────────────────────────────────────────────

function ProfileEditor({ builder }: { builder: Builder }) {
  const [name, setName] = useState(builder.name ?? "");
  const [oneLiner, setOneLiner] = useState(builder.oneLiner ?? "");
  const [bio, setBio] = useState(builder.bio ?? "");
  const [tagsInput, setTagsInput] = useState((builder.tags ?? []).join(", "));
  const [twitter, setTwitter] = useState(builder.socialLinks?.twitter ?? "");
  const [linkedin, setLinkedin] = useState(builder.socialLinks?.linkedin ?? "");
  const [github, setGithub] = useState(builder.socialLinks?.github ?? "");
  const [website, setWebsite] = useState(builder.socialLinks?.website ?? "");

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);

  // Track dirtiness
  useEffect(() => {
    const changed =
      name !== (builder.name ?? "") ||
      oneLiner !== (builder.oneLiner ?? "") ||
      bio !== (builder.bio ?? "") ||
      tagsInput !== (builder.tags ?? []).join(", ") ||
      twitter !== (builder.socialLinks?.twitter ?? "") ||
      linkedin !== (builder.socialLinks?.linkedin ?? "") ||
      github !== (builder.socialLinks?.github ?? "") ||
      website !== (builder.socialLinks?.website ?? "");
    setDirty(changed);
    if (changed) {
      setLastSaved(null);
    }
  }, [
    name,
    oneLiner,
    bio,
    tagsInput,
    twitter,
    linkedin,
    github,
    website,
    builder,
  ]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0)
        .slice(0, 10);

      await saveBuilderFields({
        name: name.trim(),
        oneLiner: oneLiner.trim(),
        bio: bio.trim(),
        tags,
        socialLinks: {
          twitter: twitter.trim(),
          linkedin: linkedin.trim(),
          github: github.trim(),
          website: website.trim(),
        },
      });

      setDirty(false);
      setLastSaved("Saved");
      toast.success("Profile updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save profile",
      );
    } finally {
      setSaving(false);
    }
  }, [name, oneLiner, bio, tagsInput, twitter, linkedin, github, website]);

  const inputClasses =
    "w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 transition-colors";

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          Edit Your Page
        </h3>
        <div className="flex items-center gap-2">
          {lastSaved && (
            <span className="flex items-center gap-1 text-[10px] text-emerald-400">
              <IconCheck size={10} />
              {lastSaved}
            </span>
          )}
          <button
            onClick={() => void handleSave()}
            disabled={!dirty || saving}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <IconDeviceFloppy size={14} />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {/* Name + One-liner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            Display Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className={inputClasses}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            One-liner
          </label>
          <input
            type="text"
            value={oneLiner}
            onChange={(e) => setOneLiner(e.target.value)}
            placeholder="What you're building in one sentence"
            className={inputClasses}
          />
        </div>
      </div>

      {/* Bio */}
      <div>
        <label className="block text-xs font-medium text-muted-foreground mb-1.5">
          Bio
        </label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Tell people about yourself and what you're working on..."
          rows={3}
          className={`${inputClasses} resize-none`}
        />
      </div>

      {/* Tags */}
      <div>
        <label className="block text-xs font-medium text-muted-foreground mb-1.5">
          Tags{" "}
          <span className="text-muted-foreground/50 font-normal">
            (comma-separated, max 10)
          </span>
        </label>
        <input
          type="text"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder="react, ai, saas, mobile"
          className={inputClasses}
        />
        {tagsInput && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {tagsInput
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 10)
              .map((tag, i) => (
                <span
                  key={i}
                  className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] text-primary"
                >
                  {tag}
                </span>
              ))}
          </div>
        )}
      </div>

      {/* Social Links */}
      <div>
        <label className="block text-xs font-medium text-muted-foreground mb-2">
          Social Links
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="Website URL"
            className={inputClasses}
          />
          <input
            type="url"
            value={github}
            onChange={(e) => setGithub(e.target.value)}
            placeholder="GitHub profile URL"
            className={inputClasses}
          />
          <input
            type="url"
            value={linkedin}
            onChange={(e) => setLinkedin(e.target.value)}
            placeholder="LinkedIn URL"
            className={inputClasses}
          />
          <input
            type="url"
            value={twitter}
            onChange={(e) => setTwitter(e.target.value)}
            placeholder="Twitter/X URL"
            className={inputClasses}
          />
        </div>
      </div>

      {/* Link to full settings */}
      <p className="text-xs text-muted-foreground">
        Need to change your handle, avatar, or connect GitHub?{" "}
        <Link
          href="/dashboard/settings"
          className="text-primary hover:text-primary/80 transition-colors"
        >
          Go to Settings
        </Link>
      </p>
    </div>
  );
}

// ── Badge Embed ───────────────────────────────────────────────────────

function BadgeEmbed({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(markdown).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [markdown]);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <h3 className="text-sm font-semibold text-foreground">
        GitHub README Badge
      </h3>
      <p className="text-xs text-muted-foreground">
        Add a badge to your GitHub README that links to your project page.
      </p>
      <div className="relative">
        <pre className="text-[11px] text-muted-foreground bg-secondary/50 rounded-lg p-3 pr-10 overflow-x-auto">
          {markdown}
        </pre>
        <button
          onClick={handleCopy}
          className="absolute top-2 right-2 p-1.5 rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
          aria-label="Copy badge code"
        >
          {copied ? (
            <IconCheck size={14} className="text-emerald-500" />
          ) : (
            <IconCopy size={14} />
          )}
        </button>
      </div>
    </div>
  );
}
