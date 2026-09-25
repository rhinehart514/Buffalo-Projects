"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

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

import { Button } from "@/components/ui/Button";
import { PageHeader, PageShell } from "@/components/ui/Surface";
import { getIdToken } from "@/lib/getIdToken";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/domain";
import { logger } from "@/utils/logger";

const SourcesSection = dynamic(() =>
  import("./sections/SourcesSection").then((module) => module.SourcesSection),
);

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const authLoading = useAuthStore((s) => s.loading);
  const router = useRouter();
  const params = useSearchParams();
  const [active, setActive] = useState<SettingsSectionId>("account");
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [connectingGithub, setConnectingGithub] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash === "profile" || hash === "privacy") {
      router.replace("/app/profile");
      return;
    }
    if (SETTINGS_SECTIONS.some((section) => section.id === hash)) {
      setActive(hash as SettingsSectionId);
    }
    if (params.get("github") === "connected") {
      toast.success("GitHub connected.");
    }
    if (params.get("github") === "error") {
      toast.error("GitHub connection failed. Try again.");
    }
  }, [params, router]);
  useEffect(() => {
    let activeRequest = true;
    if (authLoading) {
      return;
    }
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          throw new Error("Sign in to open settings.");
        }
        const response = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) {
          throw new Error("Settings couldn’t load. Try again.");
        }
        const data = (await response.json()) as { builder: Builder | null };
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
    };
  }, [user, authLoading, attempt]);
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

  return (
    <PageShell
      contentClassName="max-w-[960px] font-sans"
      header={
        <PageHeader
          eyebrow=""
          title="Account settings"
          actions={<Link href="/app">Your profile &amp; work</Link>}
        />
      }
    >
      {loading || authLoading ? (
        <p role="status">Loading settings…</p>
      ) : !user ? (
        <Link href="/signin?redirect=%2Fapp%2Fsettings">
          Sign in to open settings
        </Link>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <Button onClick={() => setAttempt((v) => v + 1)}>Try again</Button>
        </div>
      ) : !originalBuilder ? (
        <Link href="/join?start=account&redirect=%2Fapp%2Fsettings">
          Set up your account
        </Link>
      ) : (
        <>
          <div className="w-full">
            <SettingsNavigation
              active={active}
              onSelect={(id) => {
                setActive(id);
                window.history.replaceState(null, "", `#${id}`);
              }}
            />
            <div className="min-w-0">
              {active === "account" && (
                <AccountSection
                  userEmail={originalBuilder.email ?? user.email}
                  onChangeEmail={handleChangeEmail}
                  onChangePassword={handleChangePassword}
                />
              )}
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
          />
        </>
      )}
    </PageShell>
  );
}
