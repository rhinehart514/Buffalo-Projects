"use client";

import { useEffect, useState } from "react";

import { AuthAlert, AuthHeader } from "./FocusShell";

import { Button } from "@/components/ui/Button";
import { authService } from "@/services/firebaseAuth";

export interface EmailVerificationActions {
  send: () => Promise<void>;
  refresh: () => Promise<boolean>;
}

const verificationActions: EmailVerificationActions = {
  send: () => authService.sendVerificationEmail(),
  refresh: () => authService.refreshEmailVerification(),
};

export function EmailVerificationPrompt({
  email,
  onVerified,
  actions = verificationActions,
}: {
  email: string | null;
  onVerified: () => void;
  actions?: EmailVerificationActions;
}) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cooldown) {
      return;
    }
    const timer = setTimeout(() => setCooldown(false), 60_000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function send() {
    if (busy || cooldown) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await actions.send();
      setSent(true);
      setCooldown(true);
      setMessage(
        "Email sent. Open its verification link, then return here to continue.",
      );
    } catch {
      setError(
        "Could not send the verification email. Wait a moment and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (await actions.refresh()) {
        onVerified();
      } else {
        setMessage(
          "Your email is not verified yet. Open the link in your email, then check again.",
        );
      }
    } catch {
      setError(
        "Could not check verification. Try again, or sign out and sign in again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Email verification">
      <AuthHeader
        eyebrow="Account access"
        title="Verify your email to continue"
        description={
          email
            ? `Confirm that you can receive email at ${email}. Your destination will stay here while you verify.`
            : "Confirm your email before continuing. Your destination will stay here while you verify."
        }
      />
      {error ? (
        <AuthAlert>
          <p>{error}</p>
        </AuthAlert>
      ) : null}
      <p role="status" className="mb-4 text-sm text-foreground-secondary">
        {message}
      </p>
      <div className="flex flex-wrap gap-4">
        <Button disabled={busy || cooldown} onClick={() => void send()}>
          {sent ? "Resend verification email" : "Send verification email"}
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void check()}
        >
          I verified my email
        </Button>
      </div>
      {cooldown ? (
        <p className="mt-4 text-sm text-foreground-secondary">
          You can resend after one minute. Check your spam folder too.
        </p>
      ) : null}
    </section>
  );
}
