"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import {
  SectionCard,
  SettingsLine,
  SettingsWaiting,
} from "./components/SettingsAtoms";
import {
  AccountSection,
  type EmailChangeRequest,
  type PasswordChangeRequest,
} from "./sections/AccountSection";
import { AlertsSection } from "./sections/AlertsSection";
import { DangerSection, type DeletionWords } from "./sections/DangerSection";
import { DeleteAccountDialog } from "./sections/DeleteAccountDialog";
import { ExposureSection } from "./sections/ExposureSection";
import { HandoffRulesSection } from "./sections/HandoffRulesSection";
import { IdentitySection } from "./sections/IdentitySection";
import { SharingSection } from "./sections/SharingSection";

import {
  accountDeletionPreviewSchema,
  deletionPreviewWords,
} from "@/account/deletionPreviewContract";
import { ensureOwnBuilder } from "@/builders/ensureBuilder";
import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import type { Builder } from "@/domain/builderContract";
import { RECENT_AUTH_REQUIRED_CODE } from "@/lib/http/recentAuth";
import fi from "@/profile/Instrument.module.css";
import { PerPerson } from "@/profile/PerPerson";
import { clientRequest } from "@/services/http/clientRequest";
import { getIdToken } from "@/services/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

/** Where your agents are now; old links to their section land there. */
const AGENTS_PATH = "/agents";
const MOVED_TO_AGENTS = new Set(["agents", "sources", "assistant-key"]);

/** Where a section a link can name used to be, now under Account. */
const FOLDED_INTO_ACCOUNT = new Set(["privacy", "vouches"]);

export default function SettingsPage() {
  return (
    <PerPerson>
      <Settings />
    </PerPerson>
  );
}

function Settings() {
  const user = useAuthStore((s) => s.user);
  const uid = user?.uid;
  const authLoading = useAuthStore((s) => s.loading);
  const signOut = useAuthStore((s) => s.signOut);
  const router = useRouter();
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteUnderstood, setDeleteUnderstood] = useState(false);
  const [deletionWords, setDeletionWords] = useState<
    DeletionWords | null | "failed"
  >(null);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const loaded = originalBuilder !== null;
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    // Agent keys (once Connections, then Sources) moved to their own page.
    if (MOVED_TO_AGENTS.has(hash)) {
      router.replace(AGENTS_PATH);
      return;
    }
    if (FOLDED_INTO_ACCOUNT.has(hash)) {
      window.history.replaceState(null, "", "#account");
    }
  }, [router]);
  // Once the sections are drawn, a link's #section lands on its section.
  useEffect(() => {
    if (!loaded) {
      return;
    }
    const hash = window.location.hash.slice(1);
    if (hash) {
      document.getElementById(hash)?.scrollIntoView();
    }
  }, [loaded]);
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
  // What deleting would remove, counted from the account's own records, so
  // the line before the button and the confirm say it exactly.
  const hasBuilder = Boolean(originalBuilder);
  useEffect(() => {
    if (!uid || !hasBuilder) {
      return;
    }
    // Counted again when the confirm opens, so it says what goes right now.
    const controller = new AbortController();
    void clientRequest<unknown>(
      "/api/builder/me/deletion",
      {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(20000),
        ]),
      },
      "Could not count what deletion removes.",
    )
      .then((body) => {
        const preview = accountDeletionPreviewSchema.safeParse(body);
        setDeletionWords(
          preview.success ? deletionPreviewWords(preview.data) : "failed",
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDeletionWords("failed");
        }
      });
    return () => controller.abort();
  }, [uid, hasBuilder, deleteOpen]);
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
        return data.success
          ? data.data.error
          : "Unable to update your password. Try again.";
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
    if (!deleteUnderstood || !originalBuilder?.handle) {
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
          text: data.success
            ? data.data.error
            : "Unable to delete your account. Try again.",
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
        text: "Unable to delete your account. Check your connection and try again.",
        irreversible: true,
      });
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  return (
    <FormPage align="top" title="Settings">
      <div className="flex flex-col gap-10">
        {!originalBuilder && (loading || authLoading) ? (
          <SettingsWaiting what="settings" rows={4} />
        ) : !user ? (
          <Link
            href="/signin?redirect=%2Fapp%2Fsettings"
            className={fi["quiet"]}
          >
            Sign in to open settings
          </Link>
        ) : error && !originalBuilder ? (
          <div role="alert" className="flex flex-col items-start gap-2">
            <p className="text-body text-ink-2">{error}</p>
            <Button
              variant="secondary"
              onClick={() => setAttempt((v) => v + 1)}
            >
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
            <SectionCard id="profile" title="Profile">
              <IdentitySection
                builder={originalBuilder}
                onSaved={setOriginalBuilder}
              />
            </SectionCard>
            <SectionCard id="account" title="Account">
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
            </SectionCard>
            <SharingSection />
            <SectionCard id="agent-keys" title="Agents">
              <SettingsLine
                name="Your agents"
                says="Connect one, see what each recorded, limit it to some projects or switch it off."
              >
                <ButtonLink
                  variant="secondary"
                  size="sm"
                  render={<Link href={AGENTS_PATH} />}
                >
                  Open Agents
                </ButtonLink>
              </SettingsLine>
            </SectionCard>
            <HandoffRulesSection />
            <AlertsSection />
            <DangerSection
              words={deletionWords}
              onDelete={() => setDeleteOpen(true)}
            />
            <DeleteAccountDialog
              open={deleteOpen}
              onOpenChange={(open) => {
                setDeleteOpen(open);
                if (!open) {
                  setDeleteUnderstood(false);
                }
              }}
              words={deletionWords}
              understood={deleteUnderstood}
              setUnderstood={setDeleteUnderstood}
              onConfirm={() => {
                void handleDelete();
              }}
              deleting={deleting}
            />
          </>
        )}
      </div>
    </FormPage>
  );
}
