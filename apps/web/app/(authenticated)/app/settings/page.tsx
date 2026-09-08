"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
import {
  ProfileSection,
  type ProfileVisibility,
  type ProfileVouchPolicy,
} from "./sections/ProfileSection";

import { Button, ButtonLink } from "@/components/ui/Button";
import { PageHeader, PageShell } from "@/components/ui/Surface";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { Home } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { profilePrivacyResponseSchema } from "@/lib/profilePrivacyResponse";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/domain";
import { logger } from "@/utils/logger";

const SourcesSection = dynamic(() =>
  import("./sections/SourcesSection").then((module) => module.SourcesSection),
);

// ─── Helpers ─────────────────────────────────────────────────────────

// ─── Page ────────────────────────────────────────────────────────────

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
  const profilePage = usePathname() === "/app/profile";
  const profileDestination = profilePage
    ? "/app/profile"
    : "/app/settings#profile";
  const searchParams = useSearchParams();
  const reduce = useReducedMotion() ?? false;
  const [active, setActive] = useState<SettingsSectionId>("profile");

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPublication, setSavingPublication] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  const [connectingGithub, setConnectingGithub] = useState(false);

  // Profile
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Profile publication (immediate save)
  const [visibility, setVisibility] = useState<ProfileVisibility>("link");
  const [profileShareToken, setProfileShareToken] = useState<string | null>(
    null,
  );
  const [logVisible, setLogVisible] = useState(true);
  const [vouchPolicy, setVouchPolicy] = useState<ProfileVouchPolicy>("anyone");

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
    setHandle(b.handle ?? "");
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
    setLoadFailed(false);
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          setLoadFailed(true);
          return;
        }
        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok) {
          setLoadFailed(true);
          toast.error("Failed to load your identity.");
          return;
        }
        const data = (await res.json()) as { builder: Builder | null };
        if (data.builder) {
          setOriginalBuilder(data.builder);
          populateForm(data.builder);
          const privacy = resolveBuilderPrivacy(
            data.builder.privacy,
            readLegacyProfilePublic(data.builder),
          );
          if (privacy === "link") {
            const privacyResponse = await fetch("/api/builder/me/privacy", {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            });
            if (!privacyResponse.ok) {
              setLoadFailed(true);
              toast.error("Failed to load your Profile share link.");
              return;
            }
            const publication = profilePrivacyResponseSchema.safeParse(
              await privacyResponse.json(),
            );
            if (
              !publication.success ||
              publication.data.privacy !== "link" ||
              !publication.data.shareToken
            ) {
              setLoadFailed(true);
              toast.error("Failed to load your Profile share link.");
              return;
            }
            setProfileShareToken(publication.data.shareToken);
          } else {
            setProfileShareToken(null);
          }
        } else {
          setOriginalBuilder(null);
          setProfileShareToken(null);
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setLoadFailed(true);
          toast.error("Failed to load your identity.");
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [user, authLoading, initialized, populateForm, loadAttempt]);

  // ── Sticky section navigation ──
  const onSelect = useCallback((id: SettingsSectionId) => {
    setActive(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
  }, []);

  useEffect(() => {
    if (profilePage) {
      setActive("profile");
      return;
    }
    if (loading) {
      return;
    }
    const hashSectionId = window.location.hash.slice(1);
    const sectionId = hashSectionId === "privacy" ? "profile" : hashSectionId;
    if (hashSectionId === "privacy") {
      window.history.replaceState(null, "", "#profile");
    }
    const hasSection = SETTINGS_SECTIONS.some(
      (section) => section.id === sectionId,
    );
    if (hasSection) {
      setActive(sectionId as SettingsSectionId);
    }
  }, [loading, profilePage]);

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
      const normalizedHandle = handle.trim();
      if (
        normalizedHandle !== originalBuilder?.handle &&
        !(await persistBuilder({ handle: normalizedHandle }))
      ) {
        return;
      }
      const profileSaved = await persistBuilder({
        name: name.trim(),
        oneLiner: oneLiner.trim(),
        avatarUrl: avatarUrl.trim(),
        tags: skills,
      });
      if (profileSaved) {
        toast.success("Profile saved.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Privacy toggles save immediately
  const onVisibilityChange = (next: ProfileVisibility) => {
    if (savingPublication || next === visibility) {
      return;
    }
    setSavingPublication(true);
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          toast.error("Not authenticated.");
          return;
        }
        const response = await fetch("/api/builder/me/privacy", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ privacy: next }),
        });
        const publication = response.ok
          ? profilePrivacyResponseSchema.safeParse(await response.json())
          : null;
        if (
          !publication?.success ||
          publication.data.privacy !== next ||
          (next === "link" && !publication.data.shareToken)
        ) {
          toast.error("Failed to update Profile visibility.");
          return;
        }
        setVisibility(publication.data.privacy);
        setProfileShareToken(publication.data.shareToken ?? null);
        setOriginalBuilder((builder) =>
          builder ? { ...builder, privacy: publication.data.privacy } : builder,
        );
        emitBuilderChanged();
        toast.success("Profile visibility updated.");
      } catch {
        toast.error("Failed to update Profile visibility.");
      } finally {
        setSavingPublication(false);
      }
    })();
  };

  const rotateProfileShareLink = async () => {
    if (savingPublication) {
      return;
    }
    setSavingPublication(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        return;
      }
      const response = await fetch("/api/builder/me/privacy", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const publication = response.ok
        ? profilePrivacyResponseSchema.safeParse(await response.json())
        : null;
      if (
        !publication?.success ||
        publication.data.privacy !== "link" ||
        !publication.data.shareToken
      ) {
        toast.error("Failed to replace the Profile share link.");
        return;
      }
      setProfileShareToken(publication.data.shareToken);
      toast.success("Profile share link replaced.");
    } catch {
      toast.error("Failed to replace the Profile share link.");
    } finally {
      setSavingPublication(false);
    }
  };

  const onLogVisibilityChange = (next: boolean) => {
    const previous = logVisible;
    setLogVisible(next);
    void persistBuilder({ logVisible: next }).then((ok) => {
      if (ok) {
        toast.success("Work log visibility updated.");
      } else {
        setLogVisible(previous);
      }
    });
  };

  const onVouchPolicyChange = (next: ProfileVouchPolicy) => {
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
        aria-label={profilePage ? "Loading your profile" : "Loading settings"}
        aria-busy="true"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="size-2 rounded-full bg-foreground-secondary" />
          <span className="text-sm text-foreground-secondary">
            {profilePage ? "Loading your profile…" : "Loading settings…"}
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
            onClick={() =>
              router.replace(
                `/signin?redirect=${encodeURIComponent(profileDestination)}`,
              )
            }
          >
            Sign in
          </Button>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <PageShell contentClassName="max-w-3xl font-sans">
        <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Your Profile settings could not load.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-foreground-secondary">
            We could not load your profile. Your saved information and sharing
            settings have not changed.
          </p>
          <Button
            type="button"
            variant="secondary"
            className="mt-6"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
          >
            Try again
          </Button>
        </div>
      </PageShell>
    );
  }

  if (!originalBuilder) {
    return (
      <PageShell contentClassName="max-w-3xl font-sans">
        <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Create your personal profile.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-foreground-secondary">
            This account identifies you, but it does not have a profile. Add a
            name and handle first; nothing becomes public until you choose a
            publication setting.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <ButtonLink
              render={
                <Link
                  href={`/join?start=account&redirect=${encodeURIComponent(profileDestination)}`}
                />
              }
            >
              Set up profile
            </ButtonLink>
          </div>
        </div>
      </PageShell>
    );
  }

  const publicProfileHref = originalBuilder.handle
    ? `/b/${originalBuilder.handle}`
    : null;

  return (
    <PageShell
      contentClassName="max-w-[1180px] font-sans"
      header={
        <PageHeader
          eyebrow={profilePage ? "Personal profile" : "Profile publishing"}
          title={
            profilePage ? "Your profile" : "Launch and manage your profile."
          }
          description="Introduce yourself, show what you do, and choose what to share."
          className="mb-8"
          actions={
            <>
              <ButtonLink render={<Link href="/app" />} variant="ghost">
                <Home size={16} aria-hidden />
                Work
              </ButtonLink>
              <ButtonLink render={<Link href="/manage" />} variant="ghost">
                Managed resources
              </ButtonLink>
            </>
          }
        />
      }
    >
      <div>
        <div
          className={
            profilePage
              ? "mx-auto w-full"
              : "grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]"
          }
        >
          {!profilePage ? (
            <SettingsSidenav active={active} onSelect={onSelect} />
          ) : null}

          <div
            className={
              profilePage ? "min-w-0 flex-1" : "min-w-0 max-w-2xl flex-1"
            }
          >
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
                    onChangeEmail={handleChangeEmail}
                    onChangePassword={handleChangePassword}
                  />
                ) : null}

                {active === "profile" ? (
                  <ProfileSection
                    userId={user?.uid ?? ""}
                    handle={handle}
                    setHandle={setHandle}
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
                    savedProfileHref={publicProfileHref}
                    shareToken={profileShareToken}
                    visibility={visibility}
                    logVisible={logVisible}
                    vouchPolicy={vouchPolicy}
                    savingProfile={savingProfile}
                    savingPublication={savingPublication}
                    onSaveProfile={() => void handleSaveProfile()}
                    onVisibilityChange={onVisibilityChange}
                    onRotateShareLink={() => void rotateProfileShareLink()}
                    onLogVisibilityChange={onLogVisibilityChange}
                    onVouchPolicyChange={onVouchPolicyChange}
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
