"use client";

import { IconBrandGithub, IconBrandLinkedin } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback } from "react";
import { toast } from "sonner";

import { useIntegrationsData } from "./hooks/useIntegrationsData";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl border border-border bg-card ${className ?? ""}`}
    />
  );
}

function GitHubSection({
  connected,
  username,
}: {
  connected: boolean;
  username?: string;
}) {
  const [connecting, setConnecting] = useState(false);

  const handleConnect = useCallback(() => {
    setConnecting(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in to connect GitHub.");
          setConnecting(false);
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            err.error || "GitHub connection is not available right now.",
          );
          setConnecting(false);
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error("Could not start GitHub connection. Please try again.");
        setConnecting(false);
      } catch (err) {
        console.error("GitHub connect failed:", err);
        toast.error("Something went wrong connecting to GitHub.");
        setConnecting(false);
      }
    })();
  }, []);

  if (connected && username) {
    return (
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <IconBrandGithub size={20} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground">GitHub</p>
            <p className="text-xs text-muted-foreground">@{username}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs text-muted-foreground">Connected</span>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground/60 leading-relaxed">
          Your repos, languages, and commit activity auto-populate your builder
          page.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <IconBrandGithub size={20} className="text-primary" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Connect GitHub</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Your repos, languages, and commit activity will auto-populate your
            builder page.
          </p>
        </div>
      </div>

      <button
        onClick={handleConnect}
        disabled={connecting}
        className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
      >
        {connecting ? "Connecting..." : "Connect GitHub"}
      </button>

      <p className="text-[10px] text-muted-foreground/60 text-center">
        We only read public repo data. You can disconnect anytime.
      </p>
    </div>
  );
}

function LinkedInSection({
  hasUrl,
  vanityHandle,
  initialUrl,
  socialLinks,
  onRefresh,
}: {
  hasUrl: boolean;
  vanityHandle?: string;
  initialUrl: string;
  socialLinks?: Record<string, string | undefined>;
  onRefresh: () => void;
}) {
  const [linkedinUrl, setLinkedinUrl] = useState(initialUrl);
  const [saving, setSaving] = useState(false);

  const handleSave = useCallback(async () => {
    if (!linkedinUrl.trim()) {
      return;
    }
    setSaving(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Please sign in first.");
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          socialLinks: { ...socialLinks, linkedin: linkedinUrl.trim() },
        }),
      });
      if (!res.ok) {
        toast.error("Failed to save LinkedIn URL.");
        return;
      }
      toast.success("LinkedIn URL saved.");
      onRefresh();
    } catch (err) {
      console.error("LinkedIn save failed:", err);
      toast.error("Something went wrong saving LinkedIn URL.");
    } finally {
      setSaving(false);
    }
  }, [linkedinUrl, socialLinks, onRefresh]);

  if (hasUrl) {
    return (
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0a66c2]/10">
            <IconBrandLinkedin size={20} className="text-[#0a66c2]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground">LinkedIn</p>
            <p className="text-xs text-muted-foreground truncate">
              {vanityHandle ? `@${vanityHandle}` : "Profile linked"}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="h-2 w-2 rounded-full bg-[#0a66c2]" />
            <span className="text-xs text-muted-foreground">Linked</span>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground/60 leading-relaxed">
          Your LinkedIn profile is linked to your builder page.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0a66c2]/10">
          <IconBrandLinkedin size={20} className="text-[#0a66c2]" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Add LinkedIn</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Links your professional profile to your builder page.
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <input
          type="url"
          value={linkedinUrl}
          onChange={(e) => setLinkedinUrl(e.target.value)}
          placeholder="https://linkedin.com/in/your-handle"
          className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <button
          onClick={() => void handleSave()}
          disabled={saving || !linkedinUrl.trim()}
          className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

export function IntegrationsScreen() {
  const { viewState, builder, refetch } = useIntegrationsData();

  if (viewState === "loading") {
    return (
      <PageShell
        title="Connected Accounts"
        subtitle="Link your tools so your builder page stays current."
      >
        <div className="space-y-4">
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
        </div>
      </PageShell>
    );
  }

  if (
    viewState === "error" ||
    viewState === "not-signed-in" ||
    viewState === "not-builder"
  ) {
    return (
      <PageShell
        title="Connected Accounts"
        subtitle="Link your tools so your builder page stays current."
      >
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {viewState === "not-signed-in"
              ? "Please sign in to view connected accounts."
              : viewState === "not-builder"
                ? "Complete onboarding to access connected accounts."
                : "Something went wrong. Please try again."}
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

  if (!builder) {
    return null;
  }

  const hasGithub = !!builder.githubUsername && !!builder.githubStats;
  const hasLinkedInUrl = !!builder.socialLinks?.linkedin;
  const linkedInVanity = builder.linkedinProfile?.vanityHandle;

  return (
    <PageShell
      title="Connected Accounts"
      subtitle="Link your tools so your builder page stays current."
    >
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="space-y-4"
      >
        <m.div variants={staggerItem}>
          <GitHubSection
            connected={hasGithub}
            username={builder.githubUsername}
          />
        </m.div>

        <m.div variants={staggerItem}>
          <LinkedInSection
            hasUrl={hasLinkedInUrl}
            vanityHandle={linkedInVanity}
            initialUrl={builder.socialLinks?.linkedin ?? ""}
            socialLinks={builder.socialLinks}
            onRefresh={() => void refetch()}
          />
        </m.div>

        {/* View page link */}
        {builder.handle && (
          <m.div variants={staggerItem} className="pt-2">
            <Link
              href={`/b/${builder.handle}`}
              className="text-xs text-primary hover:text-primary/80 transition-colors"
            >
              View your builder page &rarr;
            </Link>
          </m.div>
        )}
      </m.div>
    </PageShell>
  );
}
