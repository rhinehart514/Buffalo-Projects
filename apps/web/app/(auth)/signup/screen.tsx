"use client";

import { getAuth } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AuthAlert,
  AuthAlertPresence,
  AuthDivider,
  AuthHeader,
  AuthIconButton,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
  FocusShell,
} from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { Eye, EyeOff } from "@/icons";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordStrength(password: string): number {
  if (!password) {
    return 0;
  }
  let passed = 0;
  if (password.length >= 8) {
    passed++;
  }
  if (/[A-Z]/.test(password)) {
    passed++;
  }
  if (/[a-z]/.test(password)) {
    passed++;
  }
  if (/\d/.test(password)) {
    passed++;
  }
  if (passed <= 1) {
    return 1;
  }
  if (passed <= 2) {
    return 2;
  }
  if (passed <= 3) {
    return 3;
  }
  return 4;
}

export function SignUpScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signUp, error, clearError } = useAuthStore();

  const [email, setEmail] = useState("");
  const [emailBlurred, setEmailBlurred] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [submitting, setSubmitting] = useState(false);
  const redirect = searchParams.get("redirect");
  const proofPageIntent = searchParams.get("intent") === "project-page";
  const safeRedirect =
    redirect && redirect.startsWith("/") && !redirect.startsWith("//")
      ? redirect
      : null;
  const signInHref = safeRedirect
    ? `/signin?redirect=${encodeURIComponent(safeRedirect)}`
    : "/signin";

  const emailError =
    emailBlurred && email.length > 0 && !EMAIL_REGEX.test(email)
      ? "Enter a valid email."
      : null;

  const strength = passwordStrength(password);
  const handleAvailable = handleStatus === "available";
  const canSubmit =
    EMAIL_REGEX.test(email) && strength >= 2 && handleAvailable && !submitting;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();

    if (!canSubmit) {
      return;
    }
    setSubmitting(true);

    // Step 1: Create Firebase Auth user
    try {
      await signUp(email, password, {});
    } catch (_err) {
      setSubmitting(false);
      return; // error handled by store
    }

    // Step 2: Create builder profile with chosen handle. This MUST succeed
    // before we send the user to /app — otherwise they land with no handle and
    // no profile in a broken workspace. So every failure keeps the form mounted
    // and surfaces why, rather than redirecting onward. A 409 means the handle
    // was raced between the live check and submit (pick another); anything else
    // is retryable.
    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) {
        setSubmitting(false);
        toast.error(
          "Account created, but we couldn't finish page setup. Please try again.",
        );
        return;
      }
      const res = await fetch("/api/builder", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ handle, mode: "solo" }),
      });
      if (!res.ok) {
        setSubmitting(false);
        if (res.status === 409) {
          setHandleStatus("taken");
          toast.error("That handle was just taken. Pick another to finish.");
        } else {
          toast.error(
            "Couldn't finish setting up your page. Please try again.",
          );
        }
        return; // Do not strand the user on /app without a profile.
      }
    } catch (err) {
      setSubmitting(false);
      logger.error("Failed to create builder profile:", err);
      toast.error(
        "Couldn't reach the server to finish setup. Please try again.",
      );
      return; // Do not strand the user on /app without a profile.
    }

    router.push(safeRedirect ?? "/app");
  };

  return (
    <FocusShell
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Already have an account?{" "}
          <AuthTextLink href={signInHref}>Sign in &rarr;</AuthTextLink>
        </p>
      }
    >
      <AuthHeader
        eyebrow={proofPageIntent ? "Create page" : "Blank page"}
        title={
          proofPageIntent
            ? "Claim your handle. Add the first project next."
            : "Claim the page. Add the first project next."
        }
        description={
          proofPageIntent
            ? "You will land on project creation so one real piece of work becomes an inspectable page."
            : "Use this path if the work is not ready to paste yet. You will land at home with a blank page and clear next steps."
        }
      />

      <LinkedInButton label="Sign up with LinkedIn" />

      <AuthDivider />

      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="flex flex-col gap-4"
      >
        <AuthAlertPresence>
          {error && (
            <AuthAlert>
              <p>{error}</p>
              {error.includes("already has an account") && (
                <AuthTextLink
                  href={signInHref}
                  className="mt-1 block text-[12px]"
                >
                  Go to sign in &rarr;
                </AuthTextLink>
              )}
            </AuthAlert>
          )}
        </AuthAlertPresence>

        <AuthInput
          id="email"
          type="email"
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setEmailBlurred(true)}
          required
          autoComplete="email"
          disabled={submitting}
          error={emailError}
        />

        <div className="flex flex-col gap-2">
          <AuthInput
            id="password"
            type={showPassword ? "text" : "password"}
            label="Password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            disabled={submitting}
            rightSlot={
              <AuthIconButton
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="size-3.5" strokeWidth={1.5} />
                ) : (
                  <Eye className="size-3.5" strokeWidth={1.5} />
                )}
              </AuthIconButton>
            }
          />
          <PasswordStrengthIndicator
            password={password}
            showRequirements={false}
          />
        </div>

        <HandleInput
          id="handle"
          label="Your handle"
          value={handle}
          onChange={setHandle}
          onStatusChange={setHandleStatus}
        />

        <AuthSubmitButton
          aria-label={submitting ? "Creating page" : "Create my page"}
          disabled={!canSubmit}
          isLoading={submitting}
          loadingLabel="Creating page"
        >
          {proofPageIntent ? "Create page" : "Claim blank page"}
        </AuthSubmitButton>

        <p className="text-center text-[12px] text-foreground-secondary">
          By creating an account, you agree to our{" "}
          <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
          <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
        </p>
      </form>
    </FocusShell>
  );
}
