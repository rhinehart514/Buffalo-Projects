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
            Create account
          </h3>
          <p className="text-sm text-[var(--pen-text-secondary,#9CA0A8)]">
            Create your project page and start building
          </p>
        </div>

        <div className="mb-5">
          <LinkedInButton label="Sign up with LinkedIn" />
        </div>

        <div className="relative mb-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#FFFFFF10]" />
          <span className="text-xs text-[var(--pen-text-tertiary,#6B6F76)]">
            or create account with email
          </span>
          <div className="h-px flex-1 bg-[#FFFFFF10]" />
        </div>

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
        >
          <div className="space-y-3">
            {(error || passwordError) && (
              <div
                id="signup-error"
                className="rounded-xl border border-[var(--pen-danger,#F87171)]/30 bg-[var(--pen-danger-muted,#F871711A)] px-4 py-3"
              >
                <p className="text-xs text-[var(--pen-danger,#F87171)]">
                  {error || passwordError}
                </p>
                {error?.includes("already has an account") && (
                  <Link
                    href="/signin"
                    className="mt-1 block text-xs font-medium text-[var(--pen-accent,#6BB8FF)] hover:text-[var(--pen-accent-strong,#4DA3FF)] transition-colors"
                  >
                    Go to sign in &rarr;
                  </Link>
                )}
              </div>
            )}

            <input
              id="name"
              type="text"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              disabled={loading}
              aria-invalid={!name.trim() && name.length > 0}
              className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[var(--pen-surface-primary,#131416)] px-4 text-sm text-[var(--pen-text-primary,#F5F5F7)] placeholder:text-[var(--pen-text-tertiary,#6B6F76)] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20] disabled:opacity-50"
            />

            <input
              id="email"
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={loading}
              aria-describedby={
                error || passwordError ? "signup-error" : undefined
              }
              className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[var(--pen-surface-primary,#131416)] px-4 text-sm text-[var(--pen-text-primary,#F5F5F7)] placeholder:text-[var(--pen-text-tertiary,#6B6F76)] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20] disabled:opacity-50"
            />

            <div>
              <input
                id="password"
                type="password"
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={loading}
                aria-describedby={
                  error || passwordError ? "signup-error" : undefined
                }
                className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[var(--pen-surface-primary,#131416)] px-4 text-sm text-[var(--pen-text-primary,#F5F5F7)] placeholder:text-[var(--pen-text-tertiary,#6B6F76)] focus:border-[#6BB8FF40] focus:outline-none focus:ring-1 focus:ring-[#6BB8FF20] disabled:opacity-50"
              />
              <PasswordStrengthIndicator
                password={password}
                showRequirements={true}
              />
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
              {loading ? "Creating account\u2026" : "Create account"}
            </m.button>

            <p className="text-center text-sm text-[var(--pen-text-secondary,#9CA0A8)]">
              Already have an account?{" "}
              <Link
                href="/signin"
                className="text-[var(--pen-accent,#6BB8FF)] hover:text-[var(--pen-accent-strong,#4DA3FF)] transition-colors"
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
