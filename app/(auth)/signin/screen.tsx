"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AuthDivider,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
  FocusShell,
} from "@/components/auth/FocusShell";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { authService } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

export function SignInScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    signIn,
    loading: authLoading,
    error,
    clearError,
  } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [timeoutError, setTimeoutError] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Show LinkedIn OAuth errors via toast
  const oauthError = searchParams.get("error");
  useEffect(() => {
    if (oauthError) {
      toast.error(oauthError);
    }
  }, [oauthError]);

  useEffect(() => {
    if (user && !authLoading) {
      const redirect = searchParams.get("redirect");
      const destination =
        redirect && redirect.startsWith("/") && !redirect.startsWith("//")
          ? redirect
          : "/app";
      router.push(destination);
    }
  }, [user, authLoading, searchParams, router]);

  useEffect(() => {
    if (submitting && hasSubmitted) {
      const timeout = setTimeout(() => {
        setTimeoutError(
          "Authentication is taking longer than expected. Please check your internet connection and try again.",
        );
      }, 5000);
      return () => clearTimeout(timeout);
    } else {
      setTimeoutError(null);
      return undefined;
    }
  }, [submitting, hasSubmitted]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    setTimeoutError(null);
    setHasSubmitted(true);
    setSubmitting(true);

    try {
      await signIn(email, password);
      const raw = searchParams.get("redirect") || "/app";
      const destination =
        raw.startsWith("/") && !raw.startsWith("//") ? raw : "/app";
      router.push(destination);
    } catch (_err) {
      // handled by store
      setSubmitting(false);
    }
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      toast.error("Enter your email first, then click forgot password.");
      return;
    }
    try {
      await authService.resetPassword(email);
      setResetSent(true);
      toast.success("Password reset email sent. Check your inbox.");
    } catch (err) {
      logger.error("Failed to authService:", err);
      toast.error(
        "Couldn't send reset email. Check the address and try again.",
      );
    }
  };

  const authError = error || timeoutError;
  // PAGES.md: never reveal which field failed
  const passwordError = authError ? "Incorrect email or password." : null;
  const redirect = searchParams.get("redirect");
  const signUpHref =
    redirect && redirect.startsWith("/") && !redirect.startsWith("//")
      ? `/signup?redirect=${encodeURIComponent(redirect)}`
      : "/signup";
  const canSubmit = email.trim().length > 0 && password.length > 0;

  return (
    <FocusShell
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Don&apos;t have an account?{" "}
          <AuthTextLink href={signUpHref}>Sign up &rarr;</AuthTextLink>
        </p>
      }
    >
      <div className="mb-6 space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7C8599]">
          My page
        </p>
        <h1 className="font-sans text-2xl font-semibold tracking-normal text-foreground">
          Return to your page.
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Keep turning work, integrations, and vouches into one page people
          actually want to open.
        </p>
      </div>

      <LinkedInButton />

      <AuthDivider />

      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        className="space-y-4"
      >
        <AuthInput
          id="email"
          type="email"
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          disabled={submitting}
        />

        <AuthInput
          id="password"
          type="password"
          label="Password"
          labelRightSlot={
            <button
              type="button"
              onClick={() => void handleForgot()}
              className="text-[12px] font-medium text-blue-300 transition-colors hover:text-blue-200 hover:underline"
            >
              {resetSent ? "Reset email sent ✓" : "Forgot password?"}
            </button>
          }
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          disabled={submitting}
          error={passwordError}
        />

        {/* Visually-hidden live region for screen readers */}
        <div aria-live="polite" className="sr-only">
          {authError ? "Sign in failed. Incorrect email or password." : ""}
        </div>

        <AuthSubmitButton
          aria-label={submitting ? "Signing in" : "Sign in"}
          disabled={submitting || !canSubmit}
          isLoading={submitting}
          loadingLabel="Signing in"
        >
          Sign in
        </AuthSubmitButton>
      </form>
    </FocusShell>
  );
}
