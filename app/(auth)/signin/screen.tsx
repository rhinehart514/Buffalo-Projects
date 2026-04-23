"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, type FormEvent } from "react";
import { toast } from "sonner";

import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { scaleIn, butterTransition } from "@/lib/animations";
import { authService } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

export function SignInScreen() {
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
          : "/dashboard";
      window.location.href = destination;
    }
  }, [user, loading, searchParams]);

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
      const raw = searchParams.get("redirect") || "/dashboard";
      const destination =
        raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
      window.location.href = destination;
    } catch (_err) {
      // handled by store
    }
  };

  return (
    <div
      className="flex min-h-[100dvh] flex-col items-center justify-center px-4"
      style={{ background: "var(--pen-bg, #0C0C0D)" }}
    >
      {/* Radial glow */}
      <div
        className="pointer-events-none absolute w-[600px] h-[600px] rounded-full opacity-40"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.12) 0%, transparent 70%)",
        }}
      />

      {/* Logo */}
      <m.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={butterTransition}
        className="mb-8 flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#3B82F6] shadow-[0_0_32px_rgba(59,130,246,0.4)]"
      >
        <span className="text-xl font-bold text-white">B</span>
      </m.div>

      {/* Card */}
      <m.div
        variants={scaleIn}
        initial="initial"
        animate="animate"
        transition={butterTransition}
        className="relative w-full max-w-[440px] rounded-2xl border border-[#FFFFFF10] bg-[#FFFFFF06] p-8 backdrop-blur-[24px]"
      >
        <div className="mb-6 text-center space-y-1.5">
          <h3 className="text-2xl font-bold tracking-tight text-[var(--pen-text-primary,#F5F5F7)]">
            Sign in
          </h3>
          <p className="text-sm text-[var(--pen-text-secondary,#9CA0A8)]">
            Welcome back to Buffalo Projects
          </p>
        </div>

        <div className="mb-5">
          <LinkedInButton />
        </div>

        <div className="relative mb-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#FFFFFF10]" />
          <span className="text-xs text-[var(--pen-text-tertiary,#6B6F76)]">
            or sign in with email
          </span>
          <div className="h-px flex-1 bg-[#FFFFFF10]" />
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
        >
          <div className="space-y-3">
            {(error || timeoutError) && (
              <div className="rounded-xl border border-[var(--pen-danger,#F87171)]/30 bg-[var(--pen-danger-muted,#F871711A)] px-4 py-3">
                <p
                  id="signin-error"
                  className="text-xs text-[var(--pen-danger,#F87171)]"
                >
                  {error || timeoutError}
                </p>
              </div>
            )}

            <input
              id="email"
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={loading}
              aria-invalid={!!(error || timeoutError)}
              aria-describedby={
                error || timeoutError ? "signin-error" : undefined
              }
              className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[var(--pen-surface-primary,#131416)] px-4 text-sm text-[var(--pen-text-primary,#F5F5F7)] placeholder:text-[var(--pen-text-tertiary,#6B6F76)] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20] disabled:opacity-50"
            />

            <div>
              <input
                id="password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={loading}
                aria-invalid={!!(error || timeoutError)}
                aria-describedby={
                  error || timeoutError ? "signin-error" : undefined
                }
                className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[var(--pen-surface-primary,#131416)] px-4 text-sm text-[var(--pen-text-primary,#F5F5F7)] placeholder:text-[var(--pen-text-tertiary,#6B6F76)] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20] disabled:opacity-50"
              />
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    void (async () => {
                      if (!email.trim()) {
                        toast.error(
                          "Enter your email first, then click forgot password.",
                        );
                        return;
                      }
                      try {
                        await authService.resetPassword(email);
                        setResetSent(true);
                        toast.success(
                          "Password reset email sent. Check your inbox.",
                        );
                      } catch (err) {
                        logger.error("Failed to authService:", err);
                        toast.error(
                          "Couldn't send reset email. Check the address and try again.",
                        );
                      }
                    })()
                  }
                  className="text-xs font-medium text-[var(--pen-accent,#6BB8FF)] transition-colors hover:text-[var(--pen-accent-strong,#4DA3FF)]"
                >
                  {resetSent ? "Reset email sent ✓" : "Forgot password?"}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4">
            <m.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.1 }}
              className="h-10 w-full rounded-full bg-[var(--pen-text-primary,#F5F5F7)] text-sm font-medium text-[var(--pen-bg,#0C0C0D)] hover:bg-white transition-all disabled:opacity-50"
              disabled={loading}
            >
              {loading ? "Signing in\u2026" : "Sign in"}
            </m.button>

            <p className="text-center text-sm text-[var(--pen-text-secondary,#9CA0A8)]">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="text-[var(--pen-accent,#6BB8FF)] hover:text-[var(--pen-accent-strong,#4DA3FF)] transition-colors"
              >
                Sign up
              </Link>
            </p>
          </div>
        </form>
      </m.div>
    </div>
  );
}
