"use client";

import { ExternalLink, Home } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { SectionCard } from "./components/SettingsAtoms";
import {
  SETTINGS_SECTIONS,
  SettingsSidenav,
  type SettingsSectionId,
} from "./components/SettingsSidenav";
import { AccountSection } from "./sections/AccountSection";
import { DangerSection } from "./sections/DangerSection";
import { DeleteAccountDialog } from "./sections/DeleteAccountDialog";
import { IdentitySection } from "./sections/IdentitySection";
import { NotificationsSection } from "./sections/NotificationsSection";
import { PrivacySection } from "./sections/PrivacySection";
import { SourcesSection } from "./sections/SourcesSection";

import {
  DiscoverySettings,
  type DiscoveryContactRequestSummary,
  type DiscoverySearchImpressionSummary,
  normalizeDiscoverySettings,
} from "@/components/settings/DiscoverySettings";
import { Button, PageHeader, PageShell } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  BuilderDiscoverySettings,
  NotificationPreference,
} from "@/types/domain";
import { logger } from "@/utils/logger";

// ─── Helpers ─────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

// ─── Page ────────────────────────────────────────────────────────────

type Visibility = "private" | "link" | "public";
type VouchPolicy = "anyone" | "approved";

export default function SettingsPage() {
  const { user, loading: authLoading, initialized } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [active, setActive] = useState<SettingsSectionId>("account");

  const [loading, setLoading] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  // Account
  const [emailEdit, setEmailEdit] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [emailCurrentPwd, setEmailCurrentPwd] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);
  const [pwdEdit, setPwdEdit] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);
  const [handleEdit, setHandleEdit] = useState(false);
  const [handle, setHandle] = useState("");
  const [linkedinConnected, setLinkedinConnected] = useState(false);
  const [connectingGithub, setConnectingGithub] = useState(false);

  // Profile
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [track, setTrack] = useState<"builder" | "impact">("builder");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Privacy (immediate save)
  const [visibility, setVisibility] = useState<Visibility>("link");
  const [showInDirectory, setShowInDirectory] = useState(true);
  const [logVisible, setLogVisible] = useState(true);
  const [vouchPolicy, setVouchPolicy] = useState<VouchPolicy>("anyone");
  const [discovery, setDiscovery] = useState<BuilderDiscoverySettings>(
    normalizeDiscoverySettings(),
  );
  const [discoveryContacts, setDiscoveryContacts] = useState<
    DiscoveryContactRequestSummary[]
  >([]);
  const [discoveryImpressions, setDiscoveryImpressions] = useState<
    DiscoverySearchImpressionSummary[]
  >([]);

  // Notifications (immediate save)
  const [vouchReceived, setVouchReceived] = useState(true);
  const [pageViewed, setPageViewed] = useState(true);
  const [marketing, setMarketing] = useState(false);

  // Danger zone — typed-handle confirm
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // ── Toast on GitHub redirect callback (preserve existing flow) ──
  useEffect(() => {
    const github = searchParams.get("github");
    const linkedin = searchParams.get("linkedin");
    if (github === "connected") {
      toast.success("GitHub connected. Your tags and activity will auto-sync.");
    } else if (github === "error") {
      const reason = searchParams.get("reason") || "unknown";
      toast.error(`GitHub connection failed: ${reason.replace(/_/g, " ")}`);
    }
    if (linkedin === "not_configured") {
      toast.error("LinkedIn connection is not available in this environment.");
    }
  }, [searchParams]);

  const populateForm = useCallback((b: Builder) => {
    setHandle(b.handle ?? "");
    setName(b.name ?? "");
    setAvatarUrl(b.avatarUrl ?? "");
    setOneLiner(
      (b as Builder & { oneLiner?: string; bio?: string }).oneLiner ??
        (b as Builder & { bio?: string }).bio ??
        "",
    );
    setSkills(b.tags ?? []);
    setLinkedinConnected(Boolean(b.socialLinks?.linkedin));
    const privacy =
      b.privacy ??
      ((b as unknown as { profilePublic?: boolean }).profilePublic === false
        ? "private"
        : "public");
    setVisibility(
      privacy === "link" ? "link" : privacy === "public" ? "public" : "private",
    );
    // Privacy toggles default to true if not set
    setShowInDirectory(b.showInDirectory ?? true);
    setLogVisible(b.logVisible ?? true);
    setDiscovery(normalizeDiscoverySettings(b.discovery));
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
        // Load notification preferences
        const notifRes = await fetch("/api/builder/me/notifications", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (notifRes.ok) {
          const notifData = (await notifRes.json()) as {
            preferences: NotificationPreference;
          };
          const prefs = notifData.preferences?.email;
          if (prefs) {
            setVouchReceived(prefs.vouchRequests ?? true);
            setPageViewed(prefs.viewNotifications ?? true);
            setMarketing(prefs.marketing ?? false);
          }
        }
        const contactsRes = await fetch("/api/discover/contacts", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (contactsRes.ok) {
          const contactsData = (await contactsRes.json()) as {
            requests: DiscoveryContactRequestSummary[];
          };
          setDiscoveryContacts(contactsData.requests ?? []);
        }
        const impressionsRes = await fetch("/api/discover/impressions", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (impressionsRes.ok) {
          const impressionsData = (await impressionsRes.json()) as {
            impressions: DiscoverySearchImpressionSummary[];
          };
          setDiscoveryImpressions(impressionsData.impressions ?? []);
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

  // ── Smooth-scroll sidenav ──
  const onSelect = useCallback((id: SettingsSectionId) => {
    setActive(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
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
      window.requestAnimationFrame(() =>
        onSelect(sectionId as SettingsSectionId),
      );
    }
  }, [loading, onSelect]);

  // Highlight active section on scroll using IntersectionObserver
  useEffect(() => {
    if (loading) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) {
          setActive(visible.target.id as SettingsSectionId);
        }
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    SETTINGS_SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) {
        observer.observe(el);
      }
    });
    return () => observer.disconnect();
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
      } catch (err) {
        logger.error("Settings save parse error", err);
      }
      return true;
    },
    [],
  );

  // Persist notification preferences
  const persistNotifPrefs = useCallback(
    async (
      patch: Partial<NotificationPreference["email"]>,
    ): Promise<boolean> => {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        return false;
      }
      const res = await fetch("/api/builder/me/notifications", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: patch }),
      });
      if (!res.ok) {
        toast.error("Failed to save notification preference.");
        return false;
      }
      return true;
    },
    [],
  );

  // Account dirty (handle only — email/password have their own submit buttons)
  const accountDirty = handle !== (originalBuilder?.handle ?? "");

  const handleSaveAccount = async () => {
    setSavingAccount(true);
    try {
      const ok = await persistBuilder({ handle: handle.trim() });
      if (ok) {
        toast.success("Account changes saved.");
        setHandleEdit(false);
      }
    } finally {
      setSavingAccount(false);
    }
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

  const handleChangeEmail = async () => {
    setEmailError(null);
    if (!newEmail || newEmail !== confirmEmail) {
      setEmailError("Emails do not match.");
      return;
    }
    if (!emailCurrentPwd) {
      setEmailError("Enter your current password.");
      return;
    }
    setSavingEmail(true);
    try {
      const token = await reauthAndGetToken(emailCurrentPwd);
      if (!token) {
        setEmailError("Incorrect current password.");
        return;
      }
      const res = await fetch("/api/auth/change-email", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ newEmail: newEmail.trim().toLowerCase() }),
      });
      if (res.status === 401) {
        setEmailError("Incorrect current password.");
        return;
      }
      if (!res.ok) {
        setEmailError("Failed to update email.");
        return;
      }
      toast.success("Email updated");
      setEmailEdit(false);
      setNewEmail("");
      setConfirmEmail("");
      setEmailCurrentPwd("");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async () => {
    setPwdError(null);
    if (newPwd !== confirmPwd) {
      setPwdError("Passwords do not match.");
      return;
    }
    if (newPwd.length < 8) {
      setPwdError("Password must be at least 8 characters.");
      return;
    }
    if (!/[A-Z]/.test(newPwd)) {
      setPwdError("Password must contain an uppercase letter.");
      return;
    }
    if (!/[0-9]/.test(newPwd)) {
      setPwdError("Password must contain a number.");
      return;
    }
    if (!currentPwd) {
      setPwdError("Enter your current password.");
      return;
    }
    setSavingPwd(true);
    try {
      const token = await reauthAndGetToken(currentPwd);
      if (!token) {
        setPwdError("Incorrect current password.");
        return;
      }
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ newPassword: newPwd }),
      });
      if (res.status === 401) {
        setPwdError("Incorrect current password.");
        return;
      }
      if (!res.ok) {
        setPwdError("Failed to update password.");
        return;
      }
      toast.success("Password updated");
      setPwdEdit(false);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } finally {
      setSavingPwd(false);
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const ok = await persistBuilder({
        name: name.trim(),
        oneLiner: oneLiner.trim(),
        avatarUrl: avatarUrl.trim(),
        tags: skills,
        track,
      });
      if (ok) {
        toast.success("Identity saved.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Privacy / notification toggles save immediately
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

  const onPrivacyToggle = (key: "directory" | "log", next: boolean) => {
    // Optimistic update
    if (key === "directory") {
      setShowInDirectory(next);
    } else {
      setLogVisible(next);
    }
    const field = key === "directory" ? "showInDirectory" : "logVisible";
    void persistBuilder({ [field]: next }).then((ok) => {
      if (ok) {
        toast.success("Privacy updated");
      } else {
        // Rollback on failure
        if (key === "directory") {
          setShowInDirectory(!next);
        } else {
          setLogVisible(!next);
        }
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

  const onDiscoveryChange = (next: BuilderDiscoverySettings) => {
    const previous = discovery;
    setDiscovery(next);
    void persistBuilder({ discovery: next }).then((ok) => {
      if (ok) {
        toast.success("Discovery preferences updated.");
      } else {
        setDiscovery(previous);
      }
    });
  };

  const onDiscoveryContactResponse = (
    id: string,
    status: "accepted" | "declined",
  ) => {
    const previous = discoveryContacts;
    setDiscoveryContacts((requests) =>
      requests.map((request) =>
        request.id === id ? { ...request, status } : request,
      ),
    );
    void (async () => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Missing token");
      }
      const res = await fetch(`/api/discover/contacts/${id}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        setDiscoveryContacts(previous);
        toast.error("Could not update contact request.");
        return;
      }
      toast.success("Contact request updated.");
    })().catch(() => {
      setDiscoveryContacts(previous);
      toast.error("Could not update contact request.");
    });
  };

  type NotifKey = "vouchReceived" | "pageViewed" | "weeklyDigest" | "marketing";

  const notifKeyToApiField: Record<
    NotifKey,
    keyof NotificationPreference["email"]
  > = {
    vouchReceived: "vouchRequests",
    pageViewed: "viewNotifications",
    weeklyDigest: "weeklyDigest",
    marketing: "marketing",
  };

  const notifSetters: Record<NotifKey, (v: boolean) => void> = {
    vouchReceived: setVouchReceived,
    pageViewed: setPageViewed,
    // weeklyDigest is no longer surfaced in the UI (cron is deferred), but
    // the backend field stays so server-side writes can still toggle it.
    weeklyDigest: () => {
      /* no-op */
    },
    marketing: setMarketing,
  };

  const onNotifChange = (key: NotifKey, next: boolean) => {
    const setter = notifSetters[key];
    const apiField = notifKeyToApiField[key];
    // Optimistic update
    setter(next);
    void persistNotifPrefs({ [apiField]: next }).then((ok) => {
      if (ok) {
        toast.success("Notification preference updated.");
      } else {
        // Rollback on failure
        setter(!next);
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
      <div className="flex min-h-dvh items-center justify-center">
        <div
          role="status"
          aria-label="Loading settings"
          className="size-6 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <div className="text-center">
          <p className="text-[14px] text-foreground-secondary">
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
      <PageShell contentClassName="max-w-[760px]">
        <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 text-center">
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">
            Create the work page for this account.
          </h1>
          <p className="mt-3 max-w-[480px] text-[14px] leading-6 text-foreground-secondary">
            This signed-in account does not have a builder profile yet. Start
            with one shipped thing so Buffalo can create the page and first
            project together.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/join">Show your work</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/app">Back to workspace</Link>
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
    <PageShell contentClassName="max-w-[1000px]">
      <div>
        <PageHeader
          eyebrow="Settings"
          title="Account and page settings."
          description="Edit the basics: account, identity, visibility, and notifications."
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

        <div className="flex gap-6">
          <SettingsSidenav active={active} onSelect={onSelect} />

          <div className="flex max-w-[680px] flex-1 flex-col gap-6">
            {/* Account */}
            <AccountSection
              userEmail={user?.email}
              emailEdit={emailEdit}
              setEmailEdit={setEmailEdit}
              newEmail={newEmail}
              setNewEmail={setNewEmail}
              confirmEmail={confirmEmail}
              setConfirmEmail={setConfirmEmail}
              emailCurrentPwd={emailCurrentPwd}
              setEmailCurrentPwd={setEmailCurrentPwd}
              emailError={emailError}
              savingEmail={savingEmail}
              onChangeEmail={() => void handleChangeEmail()}
              pwdEdit={pwdEdit}
              setPwdEdit={setPwdEdit}
              currentPwd={currentPwd}
              setCurrentPwd={setCurrentPwd}
              newPwd={newPwd}
              setNewPwd={setNewPwd}
              confirmPwd={confirmPwd}
              setConfirmPwd={setConfirmPwd}
              pwdError={pwdError}
              savingPwd={savingPwd}
              onChangePassword={() => void handleChangePassword()}
              handleEdit={handleEdit}
              setHandleEdit={setHandleEdit}
              handle={handle}
              setHandle={setHandle}
              linkedinConnected={linkedinConnected}
              onLinkedInToggle={() => {
                void (async () => {
                  if (linkedinConnected) {
                    const ok = await persistBuilder({
                      socialLinks: {
                        ...(originalBuilder?.socialLinks ?? {}),
                        linkedin: "",
                      },
                    });
                    if (ok) {
                      setLinkedinConnected(false);
                      toast.success("LinkedIn disconnected.");
                    }
                  } else {
                    window.location.href = "/api/auth/linkedin";
                  }
                })();
              }}
              accountDirty={accountDirty}
              savingAccount={savingAccount}
              onSaveAccount={() => void handleSaveAccount()}
            />

            <SourcesSection
              connectingGithub={connectingGithub}
              onConnectGithub={() => void handleGitHubConnect()}
            />

            <IdentitySection
              userId={user?.uid ?? ""}
              name={name}
              setName={setName}
              oneLiner={oneLiner}
              setOneLiner={setOneLiner}
              track={track}
              setTrack={setTrack}
              skills={skills}
              setSkills={setSkills}
              skillDraft={skillDraft}
              setSkillDraft={setSkillDraft}
              avatarUrl={avatarUrl}
              setAvatarUrl={setAvatarUrl}
              savingProfile={savingProfile}
              onSaveProfile={() => void handleSaveProfile()}
            />

            <PrivacySection
              visibility={visibility}
              showInDirectory={showInDirectory}
              logVisible={logVisible}
              vouchPolicy={vouchPolicy}
              onVisibilityChange={onVisibilityChange}
              onPrivacyToggle={onPrivacyToggle}
              onVouchPolicyChange={onVouchPolicyChange}
            />

            {/* Discovery */}
            <SectionCard id="discovery" title="Discovery">
              <DiscoverySettings
                value={discovery}
                contactRequests={discoveryContacts}
                searchImpressions={discoveryImpressions}
                onChange={onDiscoveryChange}
                onRespondToContact={onDiscoveryContactResponse}
              />
            </SectionCard>

            {/* Notifications */}
            <NotificationsSection
              vouchReceived={vouchReceived}
              pageViewed={pageViewed}
              marketing={marketing}
              onNotifChange={onNotifChange}
            />

            <DangerSection onDelete={() => setDeleteOpen(true)} />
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
