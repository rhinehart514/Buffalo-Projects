"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  SETTINGS_SECTIONS,
  SettingsSidenav,
  type SettingsSectionId,
} from "./components/SettingsSidenav";
import {
  AccountSection,
  type EmailChangeRequest,
  type PasswordChangeRequest,
} from "./sections/AccountSection";
import { DangerSection } from "./sections/DangerSection";
import { DeleteAccountDialog } from "./sections/DeleteAccountDialog";
import { IdentitySection } from "./sections/IdentitySection";
import { PrivacySection } from "./sections/PrivacySection";

import { Button, PageHeader, PageShell } from "@/components/ui";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { ExternalLink, Home } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/domain";
import { logger } from "@/utils/logger";

const SourcesSection = dynamic(() =>
  import("./sections/SourcesSection").then((module) => module.SourcesSection),
);

// ─── Helpers ─────────────────────────────────────────────────────────

// ─── Page ────────────────────────────────────────────────────────────

type Visibility = "private" | "link" | "public";
type VouchPolicy = "anyone" | "approved";

function readLegacyProfilePublic(builder: Builder): boolean | undefined {
  if (!("profilePublic" in builder)) {
    return undefined;
  }

  return typeof builder.profilePublic === "boolean"
    ? builder.profilePublic
    : undefined;
}

export default function SettingsPage() {
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.loading);
  const initialized = useAuthStore((state) => state.initialized);
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduce = useReducedMotion() ?? false;
  const [active, setActive] = useState<SettingsSectionId>("account");

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  const [connectingGithub, setConnectingGithub] = useState(false);

  // Profile
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Privacy (immediate save)
  const [visibility, setVisibility] = useState<Visibility>("link");
  const [logVisible, setLogVisible] = useState(true);
  const [vouchPolicy, setVouchPolicy] = useState<VouchPolicy>("anyone");

  // Danger zone — typed-handle confirm
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // ── Toast on GitHub redirect callback (preserve existing flow) ──
  useEffect(() => {
    const github = searchParams.get("github");
    if (github === "connected") {
      toast.success("GitHub connected. Repository metadata imported.");
    } else if (github === "error") {
      const reason = searchParams.get("reason") || "unknown";
      toast.error(`GitHub connection failed: ${reason.replace(/_/g, " ")}`);
    }
  }, [searchParams]);

  const populateForm = useCallback((b: Builder) => {
    setName(b.name ?? "");
    setAvatarUrl(b.avatarUrl ?? "");
    setOneLiner(b.oneLiner ?? b.bio ?? "");
    setSkills(b.tags ?? []);
    const privacy = resolveBuilderPrivacy(
      b.privacy,
      readLegacyProfilePublic(b),
    );
    setVisibility(
      privacy === "link" ? "link" : privacy === "public" ? "public" : "private",
    );
    setLogVisible(b.logVisible ?? true);
    setVouchPolicy(
      (b.openTo?.includes("feedback") ?? true) ? "anyone" : "approved",
    );
  }, []);

  useEffect(() => {
    if (authLoading || !initialized) {
      return;
    }
    if (!user) {
      setOriginalBuilder(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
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
          toast.error("Failed to load your identity.");
          return;
        }
        const data = (await res.json()) as { builder: Builder | null };
        if (data.builder) {
          setOriginalBuilder(data.builder);
          populateForm(data.builder);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          toast.error("Failed to load your identity.");
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [user, authLoading, initialized, populateForm]);

  // ── Sticky section navigation ──
  const onSelect = useCallback((id: SettingsSectionId) => {
    setActive(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
  }, []);

  useEffect(() => {
    if (loading) {
      return;
    }
    const sectionId = window.location.hash.slice(1);
    const hasSection = SETTINGS_SECTIONS.some(
      (section) => section.id === sectionId,
    );
    if (hasSection) {
      setActive(sectionId as SettingsSectionId);
    }
  }, [loading]);

  // ── Persist helpers ──
  const persistBuilder = useCallback(
    async (patch: Record<string, unknown>): Promise<boolean> => {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        return false;
      }
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(patch),
      });
      if (res.status === 409) {
        toast.error("That handle is already taken. Choose another.");
        return false;
      }
      if (!res.ok) {
        toast.error("Failed to save changes.");
        return false;
      }
      try {
        const data = (await res.json()) as { builder?: Builder };
        if (data.builder) {
          setOriginalBuilder(data.builder);
        }
        emitBuilderChanged();
      } catch (err) {
        logger.error("Settings save parse error", err);
      }
      return true;
    },
    [],
  );

  const handleSaveAccount = async (handle: string): Promise<boolean> => {
    const ok = await persistBuilder({ handle });
    if (ok) {
      toast.success("Account changes saved.");
    }
    return ok;
  };

  const handleGitHubConnect = async () => {
    setConnectingGithub(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        return;
      }
      const res = await fetch("/api/github/connect", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("GitHub connection is not available right now.");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } finally {
      setConnectingGithub(false);
    }
  };

  // Reauthenticate the current Firebase user with their password and return a
  // fresh ID token. Returns null when reauth fails (treat as bad password).
  const reauthAndGetToken = async (
    currentPassword: string,
  ): Promise<string | null> => {
    try {
      const { getAuth, EmailAuthProvider, reauthenticateWithCredential } =
        await import("firebase/auth");
      const fb = getAuth().currentUser;
      if (!fb || !fb.email) {
        return null;
      }
      const credential = EmailAuthProvider.credential(
        fb.email,
        currentPassword,
      );
      await reauthenticateWithCredential(fb, credential);
      return await fb.getIdToken(true);
    } catch (err) {
      logger.error("Reauth failed", err);
      return null;
    }
  };

  const handleChangeEmail = async ({
    newEmail,
    currentPassword,
  }: EmailChangeRequest): Promise<string | null> => {
    const token = await reauthAndGetToken(currentPassword);
    if (!token) {
      return "Incorrect current password.";
    }
    const res = await fetch("/api/auth/change-email", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ newEmail }),
    });
    if (res.status === 401) {
      return "Incorrect current password.";
    }
    if (!res.ok) {
      return "Failed to update email.";
    }
    toast.success("Email updated");
    setOriginalBuilder((builder) =>
      builder ? { ...builder, email: newEmail } : builder,
    );
    emitBuilderChanged();
    return null;
  };

  const handleChangePassword = async ({
    newPassword,
    currentPassword,
  }: PasswordChangeRequest): Promise<string | null> => {
    const token = await reauthAndGetToken(currentPassword);
    if (!token) {
      return "Incorrect current password.";
    }
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ newPassword }),
    });
    if (res.status === 401) {
      return "Incorrect current password.";
    }
    if (!res.ok) {
      return "Failed to update password.";
    }
    toast.success("Password updated");
    return null;
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const ok = await persistBuilder({
        name: name.trim(),
        oneLiner: oneLiner.trim(),
        avatarUrl: avatarUrl.trim(),
        tags: skills,
      });
      if (ok) {
        toast.success("Identity saved.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Privacy toggles save immediately
  const onVisibilityChange = (next: Visibility) => {
    setVisibility(next);
    void persistBuilder({
      privacy: next,
    }).then((ok) => {
      if (ok) {
        toast.success("Privacy updated");
      }
    });
  };

  const onLogVisibilityChange = (next: boolean) => {
    const previous = logVisible;
    setLogVisible(next);
    void persistBuilder({ logVisible: next }).then((ok) => {
      if (ok) {
        toast.success("Privacy updated");
      } else {
        setLogVisible(previous);
      }
    });
  };

  const onVouchPolicyChange = (next: VouchPolicy) => {
    const previous = vouchPolicy;
    setVouchPolicy(next);
    const existingOpenTo = originalBuilder?.openTo ?? [];
    const nextOpenTo =
      next === "anyone"
        ? Array.from(new Set([...existingOpenTo, "feedback" as const]))
        : existingOpenTo.filter((value) => value !== "feedback");

    void persistBuilder({ openTo: nextOpenTo }).then((ok) => {
      if (ok) {
        toast.success("Vouch policy updated.");
      } else {
        setVouchPolicy(previous);
      }
    });
  };

  const handleDelete = async () => {
    if (deleteConfirmText !== originalBuilder?.handle) {
      toast.error("Handle does not match.");
      return;
    }

    const token = await getIdToken();
    if (!token) {
      toast.error("Not authenticated.");
      return;
    }

    try {
      const res = await fetch("/api/builder/me", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Confirm-Delete": originalBuilder.handle,
        },
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        toast.error(data.error ?? "Failed to delete account.");
        return;
      }

      // Sign out and redirect to home
      const { getAuth, signOut } = await import("firebase/auth");
      await signOut(getAuth());
      router.replace("/");
    } catch (err) {
      logger.error("Account deletion error", err);
      toast.error("Failed to delete account. Please contact support.");
    }
  };

  if (loading || authLoading || !initialized) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center bg-background px-6 font-sans"
        role="status"
        aria-label="Loading settings"
        aria-busy="true"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="size-2 rounded-full bg-foreground-secondary" />
          <span className="text-sm text-foreground-secondary">
            Loading settings…
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6 font-sans">
        <div className="max-w-sm text-center">
          <p className="text-sm leading-6 text-foreground-secondary">
            Sign in to manage account, privacy, and project settings.
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => router.replace("/signin?redirect=/app/settings")}
          >
            Sign in
          </Button>
        </div>
      </div>
    );
  }

  if (!originalBuilder) {
    return (
      <PageShell contentClassName="max-w-3xl font-sans">
        <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Create the work page for this account.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-foreground-secondary">
            This signed-in account does not have a builder profile yet. Paste
            something you shipped and watch it become a structured record.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/join">Show your work</Link>
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  const publicProfileHref = originalBuilder.handle
    ? `/b/${originalBuilder.handle}`
    : "/app/settings#account";

  return (
    <PageShell
      contentClassName="max-w-reading font-sans"
      header={
        <PageHeader
          eyebrow="Settings"
          title="Account and page settings."
          description="Edit the basics: account, identity, connections, and visibility."
          className="mb-8"
          actions={
            <>
              <Button asChild variant="ghost" leftIcon={<Home size={16} />}>
                <Link href="/app">Work</Link>
              </Button>
              <Button
                asChild
                variant="secondary"
                leftIcon={<ExternalLink size={16} />}
              >
                <Link href={publicProfileHref}>
                  {originalBuilder.handle ? "View page" : "Claim handle"}
                </Link>
              </Button>
            </>
          }
        />
      }
    >
      <div>
        <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <SettingsSidenav active={active} onSelect={onSelect} />

          <div className="min-w-0 max-w-2xl flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={active}
                variants={ANIMATIONS.move.resolve(reduce)}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {active === "account" ? (
                  <AccountSection
                    userEmail={originalBuilder?.email ?? user?.email}
                    initialHandle={originalBuilder.handle ?? ""}
                    onChangeEmail={handleChangeEmail}
                    onChangePassword={handleChangePassword}
                    onSaveHandle={handleSaveAccount}
                  />
                ) : null}

                {active === "profile" ? (
                  <IdentitySection
                    userId={user?.uid ?? ""}
                    name={name}
                    setName={setName}
                    oneLiner={oneLiner}
                    setOneLiner={setOneLiner}
                    skills={skills}
                    setSkills={setSkills}
                    skillDraft={skillDraft}
                    setSkillDraft={setSkillDraft}
                    avatarUrl={avatarUrl}
                    setAvatarUrl={setAvatarUrl}
                    savingProfile={savingProfile}
                    onSaveProfile={() => void handleSaveProfile()}
                  />
                ) : null}

                {active === "sources" ? (
                  <SourcesSection
                    connectingGithub={connectingGithub}
                    onConnectGithub={() => void handleGitHubConnect()}
                    githubUsername={originalBuilder.githubUsername}
                    hasApiKey={originalBuilder.hasApiKey}
                  />
                ) : null}

                {active === "privacy" ? (
                  <PrivacySection
                    visibility={visibility}
                    logVisible={logVisible}
                    vouchPolicy={vouchPolicy}
                    onVisibilityChange={onVisibilityChange}
                    onLogVisibilityChange={onLogVisibilityChange}
                    onVouchPolicyChange={onVouchPolicyChange}
                  />
                ) : null}

                {active === "danger" ? (
                  <DangerSection onDelete={() => setDeleteOpen(true)} />
                ) : null}
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <DeleteAccountDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) {
            setDeleteConfirmText("");
          }
        }}
        builderHandle={originalBuilder.handle ?? ""}
        confirmText={deleteConfirmText}
        setConfirmText={setDeleteConfirmText}
        onConfirm={() => void handleDelete()}
      />
    </PageShell>
  );
}
