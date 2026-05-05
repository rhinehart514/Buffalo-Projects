"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AuthDivider,
  AuthInput,
  FocusShell,
} from "@/components/auth/FocusShell";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { Loader2 } from "@/icons";
import { authService } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

export function SignInScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, signIn, loading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [timeoutError, setTimeoutError] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  // Show LinkedIn OAuth errors via toast
  const oauthError = searchParams.get("error");
  useEffect(() => {
    if (oauthError) {
      toast.error(oauthError);
    }
  }, [oauthError]);

  useEffect(() => {
    if (user && !loading) {
      const redirect = searchParams.get("redirect");
      const destination =
        redirect && redirect.startsWith("/") && !redirect.startsWith("//")
          ? redirect
          : "/app";
      router.push(destination);
    }
  }, [user, loading, searchParams, router]);

  useEffect(() => {
    if (loading && hasSubmitted) {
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
  }, [loading, hasSubmitted]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    setTimeoutError(null);
    setHasSubmitted(true);

    try {
      await signIn(email, password);
      const raw = searchParams.get("redirect") || "/app";
      const destination =
        raw.startsWith("/") && !raw.startsWith("//") ? raw : "/app";
      router.push(destination);
    } catch (_err) {
      // handled by store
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

  return (
    <FocusShell
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Don&apos;t have an account?{" "}
          <Link
            href="/join"
            style={{ color: "#93C5FD" }}
            className="hover:underline"
          >
            Start your project page &rarr;
          </Link>
        </p>
      }
    >
      <div className="mb-6 space-y-1.5">
        <h1 className="font-sans text-2xl font-bold tracking-tight text-foreground">
          Welcome back.
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Sign in to your project page.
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
          disabled={loading}
        />

        <AuthInput
          id="password"
          type="password"
          label="Password"
          labelRightSlot={
            <button
              type="button"
              onClick={() => void handleForgot()}
              className="text-[12px] font-medium hover:underline"
              style={{ color: "rgba(59,130,246,0.75)" }}
            >
              {resetSent ? "Reset email sent ✓" : "Forgot password?"}
            </button>
          }
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          disabled={loading}
          error={passwordError}
        />

        {/* Visually-hidden live region for screen readers */}
        <div aria-live="polite" className="sr-only">
          {authError ? "Sign in failed. Incorrect email or password." : ""}
        </div>

        <button
          type="submit"
          aria-label={loading ? "Signing in" : "Sign in"}
          disabled={loading}
          className="flex h-11 w-full items-center justify-center rounded-button bg-foreground text-[14px] font-medium text-background shadow-[0_4px_16px_rgba(59,130,246,0.15)] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
        </button>
      </form>
    </FocusShell>
  );
}
