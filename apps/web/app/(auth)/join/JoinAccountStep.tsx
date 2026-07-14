"use client";

import { useState, type FormEvent } from "react";

import { JoinPrivacyNote, JoinStepRail } from "./JoinShared";

import {
  AuthAlert,
  AuthAlertPresence,
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
} from "@/components/auth/FocusShell";
import { HandleClaimer } from "@/components/auth/HandleClaimer";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { Surface } from "@/components/ui-next";
import { suggestHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";

export function JoinAccountStep({
  applicationMode,
  name,
  setName,
  handle,
  setHandle,
  handleStatus,
  setHandleStatus,
  handleSuggestions,
  existingHandle,
  saving,
  onComplete,
  onBack,
}: {
  applicationMode: boolean;
  name: string;
  setName: (next: string) => void;
  handle: string;
  setHandle: (next: string) => void;
  handleStatus: HandleStatus;
  setHandleStatus: (status: HandleStatus) => void;
  handleSuggestions?: string[];
  existingHandle?: string;
  saving: boolean;
  onComplete: () => void;
  onBack?: () => void;
}) {
  const { signUp, user, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [handleEdited, setHandleEdited] = useState(false);

  const onEmailChange = (next: string) => {
    setEmail(next);
    if (handleEdited || existingHandle) {
      return;
    }
    const local = next.split("@")[0] ?? "";
    const derived = suggestHandle(local.replace(/[._-]+/g, " ")).replace(
      /^-|-$/g,
      "",
    );
    if (derived.length >= 3) {
      setHandle(derived);
    }
  };

  const signedIn = Boolean(user);
  const handleReady =
    handleStatus === "available" || Boolean(existingHandle === handle);
  const credentialsReady =
    signedIn ||
    (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password) &&
      name.trim().length > 0);
  const busy = submitting || saving;
  const canSubmit = handleReady && credentialsReady && !busy;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);
    if (!signedIn) {
      try {
        await signUp(email, password, { firstName: name.trim() });
      } catch {
        setSubmitting(false);
        return;
      }
    }
    setSubmitting(false);
    onComplete();
  };

  return (
    <div className="flex flex-col">
      {applicationMode && <JoinStepRail current="account" />}

      <AuthHeader
        title={
          applicationMode ? "Where should we reach you?" : "Create your account"
        }
        description={
          applicationMode
            ? "Your account keeps the application private and gives you a place to return when the room is ready."
            : "Create a private Buffalo Projects account. You can add work when you are ready."
        }
        className="mb-6 max-w-[520px]"
      />

      {signedIn ? (
        <Surface
          variant="panel"
          radius="sm"
          padding="sm"
          className="mb-5 text-[13px] text-foreground-secondary"
        >
          Signed in as {user?.email ?? "your account"}.
        </Surface>
      ) : null}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="flex flex-col gap-4"
      >
        <AuthAlertPresence>
          {!signedIn && error && (
            <AuthAlert>
              <p>{error}</p>
            </AuthAlert>
          )}
        </AuthAlertPresence>

        {!signedIn && (
          <>
            <AuthInput
              id="join-name"
              type="text"
              label="Your name"
              placeholder="How we should address you"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              disabled={busy}
              required
            />
            <AuthInput
              id="join-email"
              type="email"
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              autoComplete="email"
              disabled={busy}
              required
            />
            <div className="flex flex-col gap-2">
              <AuthInput
                id="join-password"
                type="password"
                label="Password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                disabled={busy}
                required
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
            onChange={(next) => {
              setHandleEdited(true);
              setHandle(next);
            }}
            onStatusChange={setHandleStatus}
            suggestions={handleSuggestions}
            autoFocus={false}
          />
        </div>

        <AuthSubmitButton
          disabled={!canSubmit}
          isLoading={busy}
          loadingLabel={
            applicationMode ? "Submitting application" : "Creating account"
          }
          className="mt-1"
        >
          {applicationMode ? "Submit application" : "Create account"}
        </AuthSubmitButton>

        {!signedIn && (
          <p className="text-center text-[12px] text-foreground-secondary">
            By creating an account, you agree to our{" "}
            <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
            <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
          </p>
        )}
      </form>

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="mt-4 min-h-11 self-start text-[12px] text-foreground-secondary transition-colors hover:text-foreground disabled:opacity-50"
        >
          Back to application
        </button>
      )}

      {!signedIn && !applicationMode && (
        <p className="mt-5 text-center text-[12px] text-foreground-secondary">
          Already have an account?{" "}
          <AuthTextLink href="/signin">Sign in</AuthTextLink>
        </p>
      )}

      <JoinPrivacyNote className="mt-6" />
    </div>
  );
}
