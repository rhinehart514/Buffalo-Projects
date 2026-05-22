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
  AuthEyebrow,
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
  const { signUp, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    handleStatus === "available" &&
    !submitting;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);

    try {
      await signUp(email, password, {});
    } catch {
      setSubmitting(false);
      return;
    }

    try {
      const { getAuth } = await import("firebase/auth");
      const idToken = await getAuth().currentUser?.getIdToken();
      let firstProjectId: string | null = null;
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
              "Account created, but we couldn't create your project-backed profile.",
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
            : "Project draft saved. Next: fix the biggest density gap, then send it.",
      );
      router.push(
        firstProjectId
          ? `/app/projects/${firstProjectId}/readiness`
          : "/app/projects",
      );
    } catch (err) {
      logger.error("Failed to create builder profile:", err);
      toast.error(
        "Account created, but profile setup had an issue. You can fix this from Now.",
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

      <div className="flex flex-col gap-1">
        <AuthEyebrow>Step 2 of 2 · Claim the project workflow</AuthEyebrow>
        <h2 className="text-[18px] font-semibold text-foreground">
          Create the account that owns this profile.
        </h2>
        <p className="text-[13px] text-foreground-secondary">
          Your handle becomes the public route. The artifact above becomes the
          first project page in your workflow.
        </p>
      </div>

      <GeneratedPagePreview
        artifact={artifact}
        visibilityIntent={visibilityIntent}
      />

      <LinkedInButton label="Sign up with LinkedIn" />
      <AuthDivider />

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col gap-4"
      >
        {error && (
          <AuthAlert>
            <p>{error}</p>
          </AuthAlert>
        )}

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

        <HandleInput
          id="join-handle"
          label="Your handle"
          value={handle}
          onChange={setHandle}
          onStatusChange={setHandleStatus}
        />

        <AuthSubmitButton
          aria-label={submitting ? "Creating profile" : "Create my profile"}
          disabled={!canSubmit}
          isLoading={submitting}
          loadingLabel="Creating profile"
        >
          Create my profile
        </AuthSubmitButton>

        <p className="text-center text-[12px] text-foreground-secondary">
          By creating an account, you agree to our{" "}
          <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
          <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
        </p>
      </form>
    </div>
  );
}
