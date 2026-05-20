"use client";

import { Github, Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Button,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/accelerator";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

export function SettingsScreen() {
  const { user, loading: authLoading, initialized } = useAuthStore();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [builder, setBuilder] = useState<Builder | null>(null);

  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [visibility, setVisibility] = useState<"private" | "link" | "public">(
    "link",
  );

  const [connectingGithub, setConnectingGithub] = useState(false);

  const populateForm = useCallback((b: Builder) => {
    setHandle(b.handle ?? "");
    setName(b.name ?? "");
    setBio(b.oneLiner ?? b.bio ?? "");
    const privacy = b.privacy ?? "link";
    setVisibility(privacy === "encrypted" ? "private" : privacy);
  }, []);

  const fetchBuilder = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const res = await fetch("/api/builder", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = (await res.json()) as { builder: Builder | null };
      if (data.builder) {
        setBuilder(data.builder);
        populateForm(data.builder);
      }
    } catch {
      toast.error("Could not load settings");
    } finally {
      setLoading(false);
    }
  }, [populateForm]);

  useEffect(() => {
    if (authLoading || !initialized) {
      return;
    }
    if (!user) {
      router.replace("/signin?redirect=/app/settings");
      return;
    }
    void fetchBuilder();
  }, [user, authLoading, initialized, fetchBuilder, router]);

  const handleSave = async () => {
    if (!handle.trim() || handle.trim().length < 3) {
      toast.error("Handle must be at least 3 characters");
      return;
    }
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          handle: handle.trim().toLowerCase(),
          name: name.trim(),
          oneLiner: bio.trim(),
          privacy: visibility,
        }),
      });
      if (res.status === 409) {
        toast.error("Handle already taken");
        return;
      }
      if (!res.ok) {
        toast.error("Could not save settings");
        return;
      }
      const data = (await res.json()) as { builder?: Builder };
      if (data.builder) {
        setBuilder(data.builder);
      }
      toast.success("Settings saved");
    } catch {
      toast.error("Could not save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleGitHubConnect = async () => {
    setConnectingGithub(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/github/connect", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("GitHub connection unavailable");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      toast.error("GitHub connection failed");
    } finally {
      setConnectingGithub(false);
    }
  };

  const handleGitHubDisconnect = async () => {
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          githubUsername: null,
          githubAccessToken: null,
        }),
      });
      if (res.ok) {
        toast.success("GitHub disconnected");
        void fetchBuilder();
      }
    } catch {
      toast.error("Could not disconnect GitHub");
    }
  };

  if (loading || authLoading || !initialized) {
    return (
      <PageShell contentClassName="max-w-[600px]">
        <Skeleton variant="card" className="h-[400px]" />
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell contentClassName="max-w-[600px]">
        <div className="flex min-h-[300px] items-center justify-center">
          <Button
            onClick={() => router.replace("/signin?redirect=/app/settings")}
          >
            Sign in
          </Button>
        </div>
      </PageShell>
    );
  }

  const hasGithub = Boolean(builder?.githubUsername);
  const publicUrl = handle
    ? `buffaloprojects.com/b/${handle}`
    : "buffaloprojects.com/b/...";

  return (
    <PageShell contentClassName="max-w-[600px] pb-24">
      <PageHeader
        eyebrow="Settings"
        title="Your profile"
        description="Edit your identity, visibility, and connected sources."
      />

      <section className="mt-8">
        <h2 className="mb-4 text-[15px] font-semibold text-foreground">
          Profile
        </h2>
        <Surface variant="glass" padding="md" radius="lg" className="space-y-4">
          <div>
            <label
              htmlFor="settings-handle"
              className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
            >
              Handle
            </label>
            <input
              id="settings-handle"
              type="text"
              value={handle}
              onChange={(e) =>
                setHandle(
                  e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ""),
                )
              }
              placeholder="yourhandle"
              className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
            <p className="mt-1.5 text-[12px] text-foreground-secondary">
              {publicUrl}
            </p>
          </div>
          <div>
            <label
              htmlFor="settings-name"
              className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
            >
              Name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
          <div>
            <label
              htmlFor="settings-bio"
              className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
            >
              Bio
            </label>
            <textarea
              id="settings-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What you build"
              rows={2}
              className="w-full resize-none rounded-xl border border-glass-border bg-background px-3 py-2.5 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
        </Surface>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-[15px] font-semibold text-foreground">
          Visibility
        </h2>
        <Surface variant="glass" padding="md" radius="lg">
          <div className="space-y-2">
            {(
              [
                {
                  value: "public",
                  label: "Public",
                  description: "Anyone can view your page",
                },
                {
                  value: "link",
                  label: "Link only",
                  description: "Only people with the link can view",
                },
                {
                  value: "private",
                  label: "Private",
                  description: "Only you can view",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setVisibility(opt.value)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                  visibility === opt.value
                    ? "border-primary/40 bg-primary/5"
                    : "border-glass-border bg-background hover:bg-glass-fill-elevated",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                    visibility === opt.value
                      ? "border-primary bg-primary"
                      : "border-foreground-secondary",
                  )}
                >
                  {visibility === opt.value && (
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  )}
                </span>
                <span>
                  <span className="block text-[14px] font-medium text-foreground">
                    {opt.label}
                  </span>
                  <span className="block text-[12px] text-foreground-secondary">
                    {opt.description}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </Surface>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-[15px] font-semibold text-foreground">
          Connected sources
        </h2>
        <Surface variant="glass" padding="md" radius="lg" className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-glass-border bg-background p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-glass-fill-elevated">
                <Github
                  size={18}
                  strokeWidth={1.5}
                  className="text-foreground"
                />
              </div>
              <div>
                <p className="text-[14px] font-medium text-foreground">
                  GitHub
                </p>
                <p className="text-[12px] text-foreground-secondary">
                  {hasGithub ? builder?.githubUsername : "Not connected"}
                </p>
              </div>
            </div>
            {hasGithub ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleGitHubDisconnect()}
              >
                Disconnect
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleGitHubConnect()}
                disabled={connectingGithub}
              >
                {connectingGithub ? "Connecting..." : "Connect"}
              </Button>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-dashed border-glass-border/50 bg-transparent p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-glass-fill/50">
                <Globe
                  size={18}
                  strokeWidth={1.5}
                  className="text-foreground-secondary"
                />
              </div>
              <div>
                <p className="text-[14px] font-medium text-foreground-secondary">
                  More sources
                </p>
                <p className="text-[12px] text-foreground-secondary/60">
                  Add project links and connected accounts as proof sharpens.
                </p>
              </div>
            </div>
          </div>
        </Surface>
      </section>

      <div className="mt-8 flex justify-end">
        <Button
          variant="secondary"
          size="lg"
          onClick={() => void handleSave()}
          disabled={saving}
        >
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </PageShell>
  );
}
