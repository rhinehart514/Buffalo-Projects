"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  GeneratedPagePreview,
  TypeBadge,
  type VisibilityIntent,
} from "./JoinShared";

import {
  AuthAlert,
  AuthDivider,
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
} from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { Button, Surface } from "@/components/ui-next";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

export function JoinAccountCreationStep({
  artifact,
  rawInput,
  visibilityIntent,
  onBack,
}: {
  artifact: ParsedArtifact;
  rawInput: string;
  visibilityIntent: VisibilityIntent;
  onBack: () => void;
}) {
  const router = useRouter();
  const { signUp, user, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [submitting, setSubmitting] = useState(false);
  const signedIn = Boolean(user);

  const canSubmit =
    handleStatus === "available" &&
    (signedIn ||
      (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        password.length >= 8 &&
        /[A-Z]/.test(password) &&
        /\d/.test(password))) &&
    !submitting;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);

    if (!signedIn) {
      try {
        await signUp(email, password, {});
      } catch {
        setSubmitting(false);
        return;
      }
    }

    try {
      const { getAuth } = await import("firebase/auth");
      const idToken = await getAuth().currentUser?.getIdToken();
      let firstProjectId: string | null = null;
      if (!idToken) {
        toast.error("Sign in required.");
        setSubmitting(false);
        return;
      }
      if (idToken) {
        const res = await fetch("/api/builder", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            handle,
            mode: "solo",
            artifact: {
              type: artifact.type,
              title: artifact.title,
              description: artifact.description,
              sourceUrl: artifact.sourceUrl,
              rawInput,
            },
          }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            data.error ??
              (signedIn
                ? "We couldn't create your project-backed profile."
                : "Account created, but we couldn't create your project-backed profile."),
          );
          router.push("/app/settings");
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          defaultProject?: { id?: string };
        };
        firstProjectId = data.defaultProject?.id ?? null;
        if (firstProjectId && visibilityIntent !== "draft") {
          await fetch(`/api/builder/projects/${firstProjectId}`, {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${idToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              privacy: visibilityIntent === "link" ? "link" : "public",
            }),
          });
        }
        if (firstProjectId) {
          const vouchRes = await fetch("/api/builder/me/vouch-tokens", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              projectId: firstProjectId,
              note: `Project vouch for ${artifact.title}`,
            }),
          });
          if (vouchRes.ok && typeof navigator !== "undefined") {
            const vouchData = (await vouchRes.json().catch(() => ({}))) as {
              url?: string;
            };
            if (vouchData.url && navigator.clipboard) {
              await navigator.clipboard.writeText(vouchData.url).catch(() => {
                /* Clipboard can be unavailable after async account creation. */
              });
            }
          }
        }
      }

      toast.success(
        visibilityIntent === "publish"
          ? "Project page published. Next: send the strongest link or request one vouch."
          : visibilityIntent === "link"
            ? "Link-only project page created. Next: send the strongest link or request one vouch."
            : "Project draft saved. Next: add one piece of evidence, then send it.",
      );
      router.push(firstProjectId ? `/app/${firstProjectId}` : "/app");
    } catch (err) {
      logger.error("Failed to create builder profile:", err);
      toast.error(
        signedIn
          ? "Profile setup had an issue. You can try again from your workspace."
          : "Account created, but profile setup had an issue. You can fix this from your workspace.",
      );
      router.push("/app/settings");
      return;
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Project summary pill */}
      <Surface
        variant="panel"
        radius="sm"
        padding="sm"
        className="flex items-center gap-2"
      >
        <TypeBadge type={artifact.type} />
        <span className="truncate text-[13px] text-foreground-secondary">
          {artifact.title}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="ml-auto h-auto shrink-0 px-0 py-0 text-[12px] hover:bg-transparent"
        >
          Change
        </Button>
      </Surface>

      <AuthHeader
        eyebrow={
          signedIn
            ? "Step 2 of 2 - Create your page"
            : "Step 2 of 2 - Create your account"
        }
        title={
          signedIn
            ? "Create the page owned by this account."
            : "Create the account that owns this profile."
        }
        titleAs="h2"
        description={
          signedIn
            ? "Choose the handle for your public link. The project above becomes the first page you can send."
            : "Your handle becomes your public link. The project above becomes the first page you can send."
        }
        className="mb-0"
      />

      <GeneratedPagePreview
        artifact={artifact}
        visibilityIntent={visibilityIntent}
      />

      {signedIn ? (
        <Surface
          variant="panel"
          radius="sm"
          padding="sm"
          className="text-center text-[13px] text-foreground-secondary"
        >
          Signed in as {user?.email ?? "your account"}.
        </Surface>
      ) : (
        <>
          <LinkedInButton label="Sign up with LinkedIn" />
          <AuthDivider />
        </>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col gap-4"
      >
        {!signedIn && error && (
          <AuthAlert>
            <p>{error}</p>
          </AuthAlert>
        )}

        {!signedIn && (
          <>
            <AuthInput
              id="join-email"
              type="email"
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={submitting}
            />

            <div className="flex flex-col gap-2">
              <AuthInput
                id="join-password"
                type="password"
                label="Password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={submitting}
              />
              <PasswordStrengthIndicator
                password={password}
                showRequirements={false}
              />
            </div>
          </>
        )}

        <HandleInput
          id="join-handle"
          label="Your handle"
          value={handle}
          onChange={setHandle}
          onStatusChange={setHandleStatus}
        />

        <AuthSubmitButton
          aria-label={
            submitting
              ? "Creating profile"
              : signedIn
                ? "Create my work page"
                : "Create my profile"
          }
          disabled={!canSubmit}
          isLoading={submitting}
          loadingLabel="Creating profile"
        >
          {signedIn ? "Create my work page" : "Create my profile"}
        </AuthSubmitButton>

        {!signedIn && (
          <p className="text-center text-[12px] text-foreground-secondary">
            By creating an account, you agree to our{" "}
            <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
            <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
          </p>
        )}
      </form>
    </div>
  );
}
