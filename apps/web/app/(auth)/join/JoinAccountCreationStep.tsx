"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  GeneratedPagePreview,
  TypeBadge,
  type OwnershipIntent,
  type VisibilityIntent,
} from "./JoinShared";

import {
  AuthAlert,
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
} from "@/components/auth/FocusShell";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { Button, Surface } from "@/components/ui-next";
import { CheckCircle } from "@/icons";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

export function JoinAccountCreationStep({
  artifact,
  rawInput,
  ownershipIntent,
  visibilityIntent,
  existingBuilder,
  handle,
  handleStatus,
  onEditHandle,
  onBack,
}: {
  artifact: ParsedArtifact;
  rawInput: string;
  ownershipIntent: OwnershipIntent;
  visibilityIntent: VisibilityIntent;
  existingBuilder?: {
    handle?: string | null;
    defaultProjectId?: string | null;
  } | null;
  /** Handle already claimed in step 1. */
  handle: string;
  handleStatus: HandleStatus;
  /** Jump back to the claim step to change the handle. */
  onEditHandle: () => void;
  onBack: () => void;
}) {
  const router = useRouter();
  const { signUp, user, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const signedIn = Boolean(user);
  const existingHandle =
    signedIn && existingBuilder?.handle ? existingBuilder.handle : "";
  const usingExistingHandle = Boolean(
    existingHandle && handle === existingHandle,
  );
  const handleReady = handleStatus === "available" || usingExistingHandle;

  const canSubmit =
    handleReady &&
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
            ownershipIntent,
            artifact: {
              type: artifact.type,
              title: artifact.title,
              description: artifact.description,
              sourceUrl: artifact.sourceUrl,
              rawInput,
              metadata: artifact.metadata,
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
      }

      toast.success(
        ownershipIntent === "contributed"
          ? "Contribution saved privately. Next: ask the project owner to claim and confirm when ready."
          : "Work saved privately. Next: clarify what changed, then publish when ready.",
      );
      router.push(
        firstProjectId && ownershipIntent !== "contributed"
          ? `/app/${firstProjectId}`
          : "/app",
      );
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

  const formIntro = signedIn ? (
    <Surface
      variant="panel"
      radius="sm"
      padding="sm"
      className="text-[13px] text-foreground-secondary"
    >
      Signed in as {user?.email ?? "your account"}. We&apos;ll use this same
      account.
    </Surface>
  ) : (
    <div className="flex flex-col gap-3">
      <LinkedInButton label="Sign up with LinkedIn" />
      <div className="flex items-center gap-3 py-1">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[12px] font-medium text-foreground-secondary">
          or
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <Surface
        variant="panel"
        radius="sm"
        padding="sm"
        className="flex items-center gap-2"
      >
        <span className="hidden shrink-0 sm:inline-flex">
          <TypeBadge type={artifact.type} />
        </span>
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
            ? "Step 3 of 3 · Finish your page"
            : "Step 3 of 3 · Create your account"
        }
        title={
          signedIn
            ? "Keep this account and create its work page."
            : "Create the account that owns this profile."
        }
        titleAs="h2"
        description={
          signedIn
            ? ownershipIntent === "contributed"
              ? "The work above is saved as a private contributed-project context."
              : "The project above becomes your first private work entry, with its source packet preserved."
            : ownershipIntent === "contributed"
              ? "Your account owns the contribution record. The project owner can claim it later."
              : "Your handle becomes the route. The project above starts privately until you choose to share it."
        }
        className="mb-0 max-w-[520px]"
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
        <div className="order-2 min-w-0 lg:order-1">
          <GeneratedPagePreview
            artifact={artifact}
            visibilityIntent={visibilityIntent}
          />
        </div>

        <div className="order-1 flex min-w-0 flex-col gap-4 lg:order-2 lg:border-l lg:border-border lg:pl-6">
          {formIntro}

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

            <div className="flex flex-col gap-1.5">
              <span className="block text-[13px] font-medium text-foreground-secondary">
                Your page
              </span>
              <Surface
                variant="panel"
                radius="sm"
                padding="sm"
                className="flex items-center gap-2"
              >
                <CheckCircle
                  className="size-4 shrink-0 text-success"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-foreground-secondary">
                  buffaloprojects.com/b/
                  <span className="text-foreground">{handle}</span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onEditHandle}
                  className="h-auto shrink-0 px-0 py-0 text-[12px] hover:bg-transparent"
                >
                  Change
                </Button>
              </Surface>
            </div>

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
              className="mt-1"
            >
              {signedIn ? "Create my work page" : "Create my profile"}
            </AuthSubmitButton>

            {!signedIn && (
              <p className="text-center text-[12px] text-foreground-secondary">
                By creating an account, you agree to our{" "}
                <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
                <AuthTextLink href="/legal/privacy">
                  Privacy Policy
                </AuthTextLink>
                .
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
