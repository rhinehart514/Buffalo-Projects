"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { SettingsWaiting } from "./components/SettingsAtoms";
import {
  SETTINGS_SECTIONS,
  SettingsNavigation,
  type SettingsSectionId,
} from "./components/SettingsNavigation";
import {
  AccountSection,
  type EmailChangeRequest,
  type PasswordChangeRequest,
} from "./sections/AccountSection";
import { AlertsSection } from "./sections/AlertsSection";
import { DangerSection } from "./sections/DangerSection";
import { DeleteAccountDialog } from "./sections/DeleteAccountDialog";
import { ExposureSection } from "./sections/ExposureSection";
import { IdentitySection } from "./sections/IdentitySection";
import { VouchesSection } from "./sections/VouchesSection";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import type { Builder } from "@/domain/builderContract";
import { clientRequest } from "@/lib/http/clientRequest";
import { getIdToken } from "@/lib/http/getIdToken";
import { RECENT_AUTH_REQUIRED_CODE } from "@/lib/http/recentAuth";
import { ensureOwnBuilder } from "@/profile/ensureBuilder";
import fi from "@/profile/Instrument.module.css";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";
import { ownerVouchApi } from "@/vouches/ownerVouchApi";

const SourcesSection = dynamic(() =>
  import("./sections/SourcesSection").then((module) => module.SourcesSection),
);

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const uid = user?.uid;
  const authLoading = useAuthStore((s) => s.loading);
  const signOut = useAuthStore((s) => s.signOut);
  const router = useRouter();
  const params = useSearchParams();
  const [active, setActive] = useState<SettingsSectionId>("account");
  const [hasVouches, setHasVouches] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [connectingGithub, setConnectingGithub] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const loaded = originalBuilder !== null;
  useEffect(() => {
    if (!uid || !loaded) {
      return;
    }
    let live = true;
    // Someone with a vouch or a link out keeps the tab to hide or turn it off.
    // If the check fails, the tab stays: a control is never hidden on an error.
    void Promise.all([ownerVouchApi.listVouches(), ownerVouchApi.listLinks()])
      .then(([vouches, links]) => vouches.length + links.length > 0)
      .catch(() => true)
      .then((has) => {
        if (live) {
          setHasVouches(has);
        }
      });
    return () => {
      live = false;
    };
  }, [uid, loaded]);
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    // Identity and what is let out both live under Account now.
    if (hash === "profile" || hash === "privacy") {
      setActive("account");
      window.history.replaceState(null, "", "#account");
      return;
    }
    if (SETTINGS_SECTIONS.some((section) => section.id === hash)) {
      setActive(hash as SettingsSectionId);
    }
    if (params.get("github") === "connected") {
      say({
        look: "toast",
        tone: "done",
        text: "GitHub connected.",
        irreversible: true,
      });
    }
    if (params.get("github") === "error") {
      say({
        look: "toast",
        tone: "failed",
        text: "GitHub connection failed. Try again.",
        irreversible: true,
      });
    }
  }, [params]);
  useEffect(() => {
    let activeRequest = true;
    const controller = new AbortController();
    if (authLoading) {
      return;
    }
    if (!uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    void (async () => {
      try {
        const data = await clientRequest<{ builder: Builder | null }>(
          "/api/builder",
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(20000),
            ]),
          },
          "Settings couldn’t load. Try again.",
        );
        if (activeRequest) {
          setOriginalBuilder(data.builder);
        }
      } catch (err) {
        if (activeRequest) {
          setError(
            err instanceof Error ? err.message : "Settings couldn’t load.",
          );
        }
      } finally {
        if (activeRequest) {
          setLoading(false);
        }
      }
    })();
    return () => {
      activeRequest = false;
      controller.abort();
    };
  }, [uid, authLoading, attempt]);
  const handleGitHubConnect = async () => {
    setConnectingGithub(true);
    try {
      const token = await getIdToken();
      if (!token) {
        say({
          look: "toast",
          tone: "failed",
          text: "Sign in required.",
          irreversible: true,
        });
        return;
      }
      const res = await fetch("/api/github/connect", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        say({
          look: "toast",
          tone: "failed",
          text: "GitHub connection is not available right now.",
          irreversible: true,
        });
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      logger.error("GitHub connection error", err);
      say({
        look: "toast",
        tone: "failed",
        text: "GitHub connection is not available right now.",
        irreversible: true,
      });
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
    try {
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
        return "Could not request the email change. Try again.";
      }
      say({
        look: "toast",
        tone: "done",
        text: "Check your new inbox for a verification link.",
        irreversible: true,
      });
      return null;
    } catch (err) {
      logger.error("Email change error", err);
      return "Could not request the email change. Try again.";
    }
  };

  const handleChangePassword = async ({
    newPassword,
    currentPassword,
  }: PasswordChangeRequest): Promise<string | null> => {
    try {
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
        const data = z
          .object({ error: z.string() })
          .safeParse(await res.json().catch(() => null));
        return data.success ? data.data.error : "Failed to update password.";
      }
      // The server revokes every session after a password change. Sign this
      // browser back in with the new password so it keeps working.
      if (!(await reauthAndGetToken(newPassword))) {
        say({
          look: "toast",
          tone: "done",
          text: "Password updated. Sign in with your new password.",
          irreversible: true,
        });
        const { getAuth, signOut } = await import("firebase/auth");
        await signOut(getAuth());
        router.replace(
          `/signin?redirect=${encodeURIComponent("/app/settings")}`,
        );
        return null;
      }
      say({
        look: "toast",
        tone: "done",
        text: "Password updated",
        irreversible: true,
      });
      return null;
    } catch (err) {
      logger.error("Password change error", err);
      return "Could not update password. Try again.";
    }
  };

  const handleDelete = async () => {
    if (deletingRef.current) {
      return;
    }
    if (deleteConfirmText !== originalBuilder?.handle) {
      say({
        look: "toast",
        tone: "failed",
        text: "Handle does not match.",
        irreversible: true,
      });
      return;
    }

    deletingRef.current = true;
    setDeleting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        say({
          look: "toast",
          tone: "failed",
          text: "Not authenticated.",
          irreversible: true,
        });
        return;
      }
      const res = await fetch("/api/builder/me", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Confirm-Delete": originalBuilder.handle,
        },
      });

      if (!res.ok) {
        const data = z
          .object({ error: z.string(), code: z.string().optional() })
          .safeParse(await res.json().catch(() => null));
        if (
          res.status === 401 &&
          data.success &&
          data.data.code === RECENT_AUTH_REQUIRED_CODE
        ) {
          // Deletion needs a sign-in from the last few minutes. Sign out and
          // send the person back here after a fresh sign-in.
          say({
            look: "toast",
            tone: "failed",
            text: "For your security, sign in again to delete your account.",
            irreversible: true,
          });
          const { getAuth, signOut } = await import("firebase/auth");
          await signOut(getAuth());
          router.replace(
            `/signin?redirect=${encodeURIComponent("/app/settings")}&error=reauth_required`,
          );
          return;
        }
        say({
          look: "toast",
          tone: "failed",
          text: data.success ? data.data.error : "Failed to delete account.",
          irreversible: true,
        });
        return;
      }

      const { getAuth, signOut } = await import("firebase/auth");
      await signOut(getAuth());
      router.replace("/");
    } catch (err) {
      logger.error("Account deletion error", err);
      say({
        look: "toast",
        tone: "failed",
        text: "Failed to delete account. Please contact support.",
        irreversible: true,
      });
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  return (
    <div className={fi["settingsPage"]}>
      <header className={fi["headerTitle"]}>
        <h1 className={fi["title"]}>Settings</h1>
      </header>
      {!originalBuilder && (loading || authLoading) ? (
        <div className="w-full">
          <SettingsNavigation active={active} onSelect={setActive} />
          <div className="min-w-0">
            <SettingsWaiting what="settings" rows={4} />
          </div>
        </div>
      ) : !user ? (
        <Link href="/signin?redirect=%2Fapp%2Fsettings" className={fi["quiet"]}>
          Sign in to open settings
        </Link>
      ) : error && !originalBuilder ? (
        <div role="alert">
          <p>{error}</p>
          <Button variant="secondary" onClick={() => setAttempt((v) => v + 1)}>
            Try again
          </Button>
        </div>
      ) : !originalBuilder ? (
        <Button
          variant="secondary"
          onClick={() => {
            void ensureOwnBuilder()
              .catch(() => false)
              .then((made) => {
                if (made) {
                  setAttempt((value) => value + 1);
                } else {
                  setError("Couldn’t set up your account. Try again.");
                }
              });
          }}
        >
          Set up your account
        </Button>
      ) : (
        <>
          <div className="w-full">
            <SettingsNavigation
              active={active}
              vouches={hasVouches || active === "vouches"}
              onSelect={(id) => {
                setActive(id);
                window.history.replaceState(null, "", `#${id}`);
              }}
            />
            <div className="min-w-0">
              {active === "account" && (
                <>
                  <IdentitySection
                    builder={originalBuilder}
                    onSaved={setOriginalBuilder}
                  />
                  <AccountSection
                    userEmail={originalBuilder.email ?? user.email}
                    onChangeEmail={handleChangeEmail}
                    onChangePassword={handleChangePassword}
                    onSignOut={async () => {
                      await signOut();
                      router.replace("/");
                    }}
                  />
                  <ExposureSection
                    builder={originalBuilder}
                    onSaved={setOriginalBuilder}
                  />
                </>
              )}
              {active === "vouches" && <VouchesSection />}
              {active === "alerts" && <AlertsSection />}
              {active === "sources" && (
                <SourcesSection
                  connectingGithub={connectingGithub}
                  onConnectGithub={() => {
                    void handleGitHubConnect();
                  }}
                  githubUsername={originalBuilder.githubUsername}
                  hasApiKey={originalBuilder.hasApiKey}
                />
              )}
              {active === "danger" && (
                <DangerSection onDelete={() => setDeleteOpen(true)} />
              )}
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
            onConfirm={() => {
              void handleDelete();
            }}
            deleting={deleting}
          />
        </>
      )}
    </div>
  );
}
