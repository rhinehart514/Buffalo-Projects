"use client";

import { getAuth } from "firebase/auth";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { scaleIn, butterTransition } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

// ── SignUpScreen ────────────────────────────────────────────────────────

export function SignUpScreen() {
  const { signUp, loading, error, clearError } = useAuthStore();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // ── Submit: Firebase Auth + builder profile creation ─────────────────

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    setPasswordError(null);

    if (!name.trim()) {
      return;
    }

    // Password validation
    const hasMinLength = password.length >= 8;
    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasNumber = /\d/.test(password);

    if (!hasMinLength || !hasUppercase || !hasLowercase || !hasNumber) {
      setPasswordError(
        "Password must be at least 8 characters with uppercase, lowercase, and a number.",
      );
      return;
    }

    // Step 1: Create Firebase Auth user
    try {
      await signUp(email, password, {
        firstName: name.split(" ")[0],
        lastName: name.split(" ").slice(1).join(" ") || undefined,
      });
    } catch (_err) {
      return; // error handled by authStore, displayed via `error` state
    }

    // Step 2: Create builder profile (handle auto-generates from name server-side)
    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      if (idToken) {
        await fetch("/api/builder", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ name, mode: "solo" }),
        });
      }
    } catch (err) {
      logger.error("Failed to getAuth:", err);
      toast.error(
        "Account created, but profile setup had an issue. You can fix this from your dashboard.",
      );
    }

    toast.success("You're in. Head to your dashboard to get started.");
    window.location.href = "/dashboard";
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
            Join Buffalo Projects
          </h3>
          <p className="text-sm text-muted-foreground">
            Create your page. Add what you&apos;re working on. Start getting
            found.
          </p>
        </div>

        <div className="mb-6">
          <LinkedInButton label="Sign up with LinkedIn" />
        </div>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">
              or create account with email
            </span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
        >
          <div className="space-y-4">
            {(error || passwordError) && (
              <div
                id="signup-error"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3"
              >
                <p className="text-xs text-destructive">
                  {error || passwordError}
                </p>
                {error?.includes("already has an account") && (
                  <Link
                    href="/signin"
                    className="mt-1 block text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                  >
                    Go to sign in &rarr;
                  </Link>
                )}
              </div>
            )}

            {/* Name Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="name"
                className="text-sm font-medium text-foreground"
              >
                Name{" "}
                <span className="text-muted-foreground text-xs font-normal">
                  *
                </span>
              </label>
              <input
                id="name"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
                disabled={loading}
                aria-invalid={!name.trim() && name.length > 0}
                className="h-14 w-full rounded-input border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30 disabled:opacity-50"
              />
            </div>

            {/* Email Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-sm font-medium text-foreground"
              >
                Email{" "}
                <span className="text-muted-foreground text-xs font-normal">
                  *
                </span>
              </label>
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={loading}
                aria-describedby={
                  error || passwordError ? "signup-error" : undefined
                }
                className="h-14 w-full rounded-input border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30 disabled:opacity-50"
              />
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-sm font-medium text-foreground"
              >
                Password{" "}
                <span className="text-muted-foreground text-xs font-normal">
                  *
                </span>
              </label>
              <input
                id="password"
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={loading}
                aria-describedby={
                  error || passwordError ? "signup-error" : undefined
                }
                className="h-14 w-full rounded-input border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30 disabled:opacity-50"
              />
              <PasswordStrengthIndicator
                password={password}
                showRequirements={true}
              />
            </div>

            {/* Handle auto-generates from name — can be changed in settings */}
          </div>

          <div className="mt-6 flex flex-col gap-4">
            <m.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.1 }}
              className="min-h-[44px] w-full rounded-button bg-primary px-6 text-base font-medium text-primary-foreground hover:bg-primary-hover transition-colors disabled:opacity-50"
              disabled={loading}
            >
              {loading ? "Creating account\u2026" : "Create account"}
            </m.button>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/signin"
                className="text-primary hover:text-primary/80 transition-colors"
              >
                Sign in
              </Link>
            </p>
          </div>
        </form>
      </m.div>
    </div>
  );
}
