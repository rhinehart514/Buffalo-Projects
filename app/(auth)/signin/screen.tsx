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
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 pt-16">
      <m.div
        variants={scaleIn}
        initial="initial"
        animate="animate"
        transition={butterTransition}
        className="w-full max-w-md rounded-card border border-border bg-surface p-8 md:p-10"
      >
        <div className="space-y-1 mb-6">
          <h3 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Sign in
          </h3>
          <p className="text-sm text-muted-foreground">
            Continue building your project.
          </p>
        </div>

        <div className="mb-6">
          <LinkedInButton />
        </div>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">
              or sign in with email
            </span>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
        >
          <div className="space-y-4">
            {(error || timeoutError) && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3">
                <p id="signin-error" className="text-xs text-destructive">
                  {error || timeoutError}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-sm font-medium text-foreground"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="you@buffaloprojects.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={loading}
                aria-invalid={!!(error || timeoutError)}
                aria-describedby={
                  error || timeoutError ? "signin-error" : undefined
                }
                className="h-14 w-full rounded-input border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30 disabled:opacity-50"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-sm font-medium text-foreground"
                >
                  Password
                </label>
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
                  className="text-xs font-medium text-primary transition-colors hover:text-primary/80"
                >
                  {resetSent ? "Reset email sent ✓" : "Forgot password?"}
                </button>
              </div>
              <input
                id="password"
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={loading}
                aria-invalid={!!(error || timeoutError)}
                aria-describedby={
                  error || timeoutError ? "signin-error" : undefined
                }
                className="h-14 w-full rounded-input border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30 disabled:opacity-50"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4">
            <m.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.1 }}
              className="h-12 w-full rounded-button bg-primary text-base font-medium text-primary-foreground hover:bg-primary-hover transition-all disabled:opacity-50 min-h-[44px]"
              disabled={loading}
            >
              {loading ? "Signing in\u2026" : "Sign in"}
            </m.button>

            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="text-primary hover:text-primary/80 transition-colors"
              >
                Start building &rarr;
              </Link>
            </p>
          </div>
        </form>
      </m.div>
    </div>
  );
}
