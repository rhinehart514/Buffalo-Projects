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
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { Surface } from "@/components/ui-next";
import { suggestHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";

/**
 * Step 2 (paste-first). The "keep" gate: the record preview already exists in
 * client state — this step only ensures an authenticated user + an available
 * handle, then hands back to the orchestrator, which saves the collected work
 * (privately) in one pass. No builder writes happen here.
 */
export function JoinAccountStep({
  name,
  setName,
  handle,
  setHandle,
  handleStatus,
  setHandleStatus,
  handleSuggestions,
  existingHandle,
  recordCount,
  throughLine,
  featuredTitle,
  saving,
  onComplete,
  onBack,
}: {
  /** Optional display name — headlines the public page; handle is the fallback. */
  name: string;
  setName: (next: string) => void;
  handle: string;
  setHandle: (next: string) => void;
  handleStatus: HandleStatus;
  setHandleStatus: (status: HandleStatus) => void;
  handleSuggestions?: string[];
  /** Handle already on a signed-in builder, if any. */
  existingHandle?: string;
  /** Included work items waiting to be saved once the record is claimed. */
  recordCount: number;
  /** The synthesized through-line — carries the reveal forward so the thing
   *  being claimed is NAMED, not reduced to a count. Undefined on the by-hand /
   *  bare-account paths. */
  throughLine?: string;
  /** The featured project title — the work the record leads with. */
  featuredTitle?: string;
  /** True while the orchestrator is saving the record after auth completes. */
  saving: boolean;
  onComplete: () => void;
  onBack: () => void;
}) {
  const { signUp, user, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Once the builder edits the handle by hand we stop auto-deriving it, so we
  // never overwrite a deliberate choice on the next email keystroke.
  const [handleEdited, setHandleEdited] = useState(false);

  // Collapse the third decision: derive a handle from the email as it's typed
  // so most builders never have to invent one. They can still override it —
  // editing the handle field latches `handleEdited` and stops the auto-fill.
  const onEmailChange = (next: string) => {
    setEmail(next);
    if (handleEdited) {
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

  const onHandleChange = (next: string) => {
    setHandleEdited(true);
    setHandle(next);
  };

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

  const busy = submitting || saving;
  const canSubmit = handleReady && credentialsValid && !busy;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);

    if (!signedIn) {
      try {
        // The single name field maps to firstName, which registration uses
        // as the display name verbatim when no lastName is given.
        await signUp(
          email,
          password,
          name.trim() ? { firstName: name.trim() } : {},
        );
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
      <JoinStepRail current="account" />

      {/* Carry the reveal forward: when synthesis produced a through-line, the
          claim NAMES what's being kept (the identity + the lead work) instead
          of reducing it to a count string. */}
      {throughLine ? (
        <div className="mb-6 flex flex-col gap-2 max-w-[520px]">
          <p className="eyebrow text-foreground-tertiary">Keep this record</p>
          <h1 className="text-[clamp(1.5rem,4vw,2rem)] font-semibold leading-[1.1] tracking-tight text-foreground text-balance">
            {throughLine}
          </h1>
          <p className="text-[13px] leading-5 text-foreground-secondary">
            {featuredTitle ? `Led by ${featuredTitle}. ` : ""}
            Claim a handle and it saves privately — yours to publish when
            you&apos;re ready.
          </p>
        </div>
      ) : (
        <AuthHeader
          title="Keep this record"
          description={
            recordCount > 0
              ? `${recordCount} work item${recordCount === 1 ? "" : "s"} ready to save privately. Claim a handle so the record is yours.`
              : "Claim a handle so your record is yours — it saves privately."
          }
          className="mb-6 max-w-[520px]"
        />
      )}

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
              label="Your name (optional)"
              placeholder="How it appears on your page"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              disabled={busy}
            />
            <AuthInput
              id="join-email"
              type="email"
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              required
              autoComplete="email"
              disabled={busy}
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
                disabled={busy}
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
            onChange={onHandleChange}
            onStatusChange={setHandleStatus}
            suggestions={handleSuggestions}
            autoFocus={false}
          />
        </div>

        <AuthSubmitButton
          disabled={!canSubmit}
          isLoading={busy}
          loadingLabel={saving ? "Saving your record" : "Creating account"}
          className="mt-1"
        >
          {recordCount > 0 ? "Claim & save privately" : "Continue"}
        </AuthSubmitButton>

        {!signedIn && (
          <p className="text-center text-[12px] text-foreground-secondary">
            By creating an account, you agree to our{" "}
            <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
            <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
          </p>
        )}
      </form>

      <button
        type="button"
        onClick={onBack}
        disabled={busy}
        className="mt-4 text-left text-[12px] text-foreground-secondary transition-colors hover:text-foreground"
      >
        ← Back
      </button>

      <JoinPrivacyNote className="mt-6" />
    </div>
  );
}
