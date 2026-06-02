"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { JoinPrivacyNote, JoinStepRail } from "./JoinShared";

import {
  AuthAlert,
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
} from "@/components/auth/FocusShell";
import { HandleClaimer } from "@/components/auth/HandleClaimer";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { Surface } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

/**
 * Step 1 (account-first). Creates the account + reserves the handle, then hands
 * off to the authenticated work step. Deliberately minimal — this is the signup
 * wall, so it stays fast: email + password + handle, or LinkedIn.
 */
export function JoinAccountStep({
  handle,
  setHandle,
  handleStatus,
  setHandleStatus,
  handleSuggestions,
  existingHandle,
  onComplete,
}: {
  handle: string;
  setHandle: (next: string) => void;
  handleStatus: HandleStatus;
  setHandleStatus: (status: HandleStatus) => void;
  handleSuggestions?: string[];
  /** Handle already on a signed-in builder, if any. */
  existingHandle?: string;
  onComplete: () => void;
}) {
  const { signUp, user, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const signedIn = Boolean(user);
  const usingExistingHandle = Boolean(
    existingHandle && handle === existingHandle,
  );
  const handleReady = handleStatus === "available" || usingExistingHandle;

  const credentialsValid =
    signedIn ||
    (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /\d/.test(password));

  const canSubmit = handleReady && credentialsValid && !submitting;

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
      if (!idToken) {
        toast.error("Sign in required.");
        setSubmitting(false);
        return;
      }
      // Reserve the handle + create the builder, but defer real work items to
      // the next step (which loops /api/builder/projects).
      const res = await fetch("/api/builder", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          handle,
          mode: "solo",
          skipDefaultProject: true,
        }),
      });
      if (!res.ok && res.status !== 409) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        // A 409 means the builder/handle already exists for this account — that
        // is fine, we just proceed to the work step.
        toast.error(data.error ?? "Couldn't set up your account.");
        setSubmitting(false);
        return;
      }
      onComplete();
    } catch (err) {
      logger.error("Account-first setup failed:", err);
      toast.error("Account created, but setup had an issue. Try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col">
      <JoinStepRail current="account" />

      <AuthHeader
        title="Claim your builder account"
        description="Your account first — then connect GitHub and pull in everything you've shipped. About 20 seconds."
        className="mb-6 max-w-[520px]"
      />

      {signedIn ? (
        <Surface
          variant="panel"
          radius="sm"
          padding="sm"
          className="mb-4 text-[13px] text-foreground-secondary"
        >
          Signed in as {user?.email ?? "your account"}. Pick a handle to
          continue.
        </Surface>
      ) : (
        <div className="mb-4 flex flex-col gap-3">
          <LinkedInButton label="Sign up with LinkedIn" />
          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[12px] font-medium text-foreground-secondary">
              or
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>
        </div>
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

        <div className="flex flex-col gap-1.5">
          <span className="block text-[13px] font-medium text-foreground-secondary">
            Choose your handle
          </span>
          <HandleClaimer
            value={handle}
            onChange={setHandle}
            onStatusChange={setHandleStatus}
            suggestions={handleSuggestions}
            autoFocus={false}
          />
        </div>

        <AuthSubmitButton
          disabled={!canSubmit}
          isLoading={submitting}
          loadingLabel="Creating account"
          className="mt-1"
        >
          Continue
        </AuthSubmitButton>

        {!signedIn && (
          <p className="text-center text-[12px] text-foreground-secondary">
            By creating an account, you agree to our{" "}
            <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
            <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
          </p>
        )}
      </form>

      <JoinPrivacyNote className="mt-6" />
    </div>
  );
}
