"use client";

import { IconExternalLink } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import React from "react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

// ─── Atoms ────────────────────────────────────────────────────────────────────

function GlassInput({
  id,
  value,
  onChange,
  placeholder,
  disabled,
  prefix,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  prefix?: string;
}) {
  if (prefix) {
    return (
      <div className="flex h-10 w-full overflow-hidden rounded-[12px] border border-glass-border bg-glass-fill focus-within:border-primary/40">
        <span className="flex items-center border-r border-glass-border px-3 text-[13px] text-foreground-secondary">
          {prefix}
        </span>
        <input
          id={id}
          type="text"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-transparent px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none disabled:opacity-60"
        />
      </div>
    );
  }

  return (
    <input
      id={id}
      type="text"
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-[12px] border border-glass-border bg-glass-fill px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40 disabled:opacity-60"
    />
  );
}

function GlassTextarea({
  id,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      id={id}
      value={value}
      rows={rows}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full resize-none rounded-[12px] border border-glass-border bg-glass-fill px-3 py-2.5 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40"
    />
  );
}

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-[13px] font-medium text-foreground-secondary"
    >
      {children}
    </label>
  );
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[20px] border border-glass-border bg-glass-fill p-6 backdrop-blur-[56px]">
      <h2 className="text-[16px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
        {title}
      </h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export function ProfileScreen() {
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  // "anyone" = any logged-in user can vouch | "approved" = vouch requests need approval
  const [vouchPolicy, setVouchPolicy] = useState<"anyone" | "approved">(
    "anyone",
  );

  const populateForm = useCallback((b: Builder) => {
    setHandle(b.handle ?? "");
    setName(b.name ?? "");
    setOneLiner((b as Builder & { oneLiner?: string }).oneLiner ?? b.bio ?? "");
    setBio(b.bio ?? "");
    setAvatarUrl(b.avatarUrl ?? "");
    // Derive vouch policy from openTo — if "feedback" is present, treat as open
    setVouchPolicy(
      (b.openTo?.includes("feedback") ?? true) ? "anyone" : "approved",
    );
  }, []);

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
          return;
        }
        const data = (await res.json()) as { builder: Builder | null };
        if (data.builder) {
          setOriginalBuilder(data.builder);
          populateForm(data.builder);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          logger.error("Profile load error", err);
          toast.error("Failed to load your profile.");
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [user, populateForm]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        return;
      }

      // Build openTo array — preserve existing values, toggle "feedback" flag
      const existingOpenTo = originalBuilder?.openTo ?? [];
      const nextOpenTo =
        vouchPolicy === "anyone"
          ? Array.from(new Set([...existingOpenTo, "feedback" as const]))
          : existingOpenTo.filter((v) => v !== "feedback");

      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          handle: handle.trim(),
          name: name.trim(),
          oneLiner: oneLiner.trim(),
          bio: bio.trim(),
          avatarUrl: avatarUrl.trim(),
          openTo: nextOpenTo,
        }),
      });

      if (res.status === 409) {
        toast.error("That handle is already taken. Choose another.");
        return;
      }
      if (!res.ok) {
        toast.error("Failed to save profile.");
        return;
      }

      try {
        const data = (await res.json()) as { builder?: Builder };
        if (data.builder) {
          setOriginalBuilder(data.builder);
          populateForm(data.builder);
        }
      } catch (err) {
        logger.error("Profile save parse error", err);
      }

      toast.success("Profile saved.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div
          role="status"
          aria-label="Loading profile"
          className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary"
        />
      </div>
    );
  }

  if (!originalBuilder) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <p className="text-[14px] text-foreground-secondary">
          No builder profile found.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh px-8 py-10 md:px-12 md:pl-24">
      <div className="mx-auto max-w-[640px]">
        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0, 0, 0.58, 1] }}
          className="mb-8"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-[28px] font-bold tracking-[-0.01em] text-foreground font-[family-name:var(--font-geist)]">
                Profile
              </h1>
              <p className="text-[14px] text-foreground-secondary">
                How you appear on your public page.
              </p>
            </div>
            {handle && (
              <Link
                href={`/b/${handle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 rounded-[12px] border border-glass-border bg-glass-fill px-3 py-2 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
              >
                <IconExternalLink size={14} stroke={1.75} />
                View public page
              </Link>
            )}
          </div>
        </m.div>

        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0, 0, 0.58, 1], delay: 0.05 }}
          className="space-y-5"
        >
          {/* Identity */}
          <SectionCard title="Identity">
            {/* Avatar preview + URL */}
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-glass-border bg-glass-fill-elevated">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Avatar preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[22px] font-semibold text-foreground-secondary">
                    {(name || user?.email || "B").charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-1.5">
                <FieldLabel htmlFor="profile-avatar">Avatar URL</FieldLabel>
                <GlassInput
                  id="profile-avatar"
                  value={avatarUrl}
                  onChange={setAvatarUrl}
                  placeholder="https://..."
                />
                <p className="text-[12px] text-foreground-secondary">
                  Direct image URL. Paste a LinkedIn, GitHub, or hosted photo
                  URL.
                </p>
              </div>
            </div>

            {/* Name */}
            <div className="space-y-1.5">
              <FieldLabel htmlFor="profile-name">Display name</FieldLabel>
              <GlassInput
                id="profile-name"
                value={name}
                onChange={setName}
                placeholder="Your name"
              />
            </div>

            {/* Handle */}
            <div className="space-y-1.5">
              <FieldLabel htmlFor="profile-handle">Handle</FieldLabel>
              <GlassInput
                id="profile-handle"
                value={handle}
                onChange={setHandle}
                placeholder="your-handle"
                prefix="buffaloprojects.com/b/"
              />
              {handle.length > 0 && handle.length < 3 && (
                <p className="text-[12px] text-warning">
                  Handle must be at least 3 characters.
                </p>
              )}
            </div>
          </SectionCard>

          {/* Bio */}
          <SectionCard title="Bio">
            <div className="space-y-1.5">
              <FieldLabel htmlFor="profile-oneliner">One-liner</FieldLabel>
              <GlassInput
                id="profile-oneliner"
                value={oneLiner}
                onChange={setOneLiner}
                placeholder="What you build, in one line."
              />
              <p className="text-[12px] text-foreground-secondary">
                Shown under your name on the public page.
              </p>
            </div>

            <div className="space-y-1.5">
              <FieldLabel htmlFor="profile-bio">Bio</FieldLabel>
              <GlassTextarea
                id="profile-bio"
                value={bio}
                onChange={setBio}
                placeholder="A bit more about you, your background, and what you're building."
                rows={4}
              />
            </div>
          </SectionCard>

          {/* Vouch settings */}
          <SectionCard title="Vouches">
            <p className="text-[13px] text-foreground-secondary -mt-1">
              Who can vouch for your work on your public page.
            </p>

            <div
              role="radiogroup"
              aria-label="Vouch policy"
              className="space-y-2"
            >
              {(
                [
                  {
                    value: "anyone",
                    label: "Anyone",
                    description:
                      "Any logged-in user can submit a vouch for you. Vouches are visible immediately.",
                  },
                  {
                    value: "approved",
                    label: "Approved only",
                    description:
                      "Vouch requests go to your inbox first. You approve before they appear publicly.",
                  },
                ] as const
              ).map((opt) => {
                const isOn = vouchPolicy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    onClick={() => setVouchPolicy(opt.value)}
                    className={`flex w-full items-start gap-3 rounded-[14px] border px-4 py-3 text-left transition-colors ${
                      isOn
                        ? "border-primary/40 bg-glass-fill-elevated"
                        : "border-glass-border bg-glass-fill hover:bg-glass-fill-elevated"
                    }`}
                  >
                    <span
                      className={`mt-0.5 inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                        isOn
                          ? "border-primary bg-primary"
                          : "border-foreground-secondary"
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-[14px] font-semibold text-foreground">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-foreground-secondary">
                        {opt.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          {/* Save */}
          <div className="flex items-center justify-between pt-1">
            <p className="text-[13px] text-foreground-secondary">
              Changes are not auto-saved.
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex h-10 items-center rounded-[12px] bg-primary/10 border border-primary/20 px-5 text-[13px] font-semibold text-primary shadow-[0_0_16px_rgba(59,130,246,0.12)] transition-all hover:bg-primary/15 hover:shadow-[0_0_20px_rgba(59,130,246,0.2)] disabled:opacity-40"
            >
              {saving ? "Saving..." : "Save profile"}
            </button>
          </div>
        </m.div>
      </div>
    </div>
  );
}
