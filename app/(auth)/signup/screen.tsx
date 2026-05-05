"use client";

import { getAuth } from "firebase/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AuthDivider,
  AuthInput,
  FocusShell,
} from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { Eye, EyeOff, Loader2 } from "@/icons";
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
  const { signUp, loading, error, clearError } = useAuthStore();

  const [email, setEmail] = useState("");
  const [emailBlurred, setEmailBlurred] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");

  const emailError =
    emailBlurred && email.length > 0 && !EMAIL_REGEX.test(email)
      ? "Enter a valid email."
      : null;

  const strength = passwordStrength(password);
  const handleAvailable = handleStatus === "available";
  const canSubmit =
    EMAIL_REGEX.test(email) && strength >= 2 && handleAvailable && !loading;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();

    if (!canSubmit) {
      return;
    }

    // Step 1: Create Firebase Auth user
    try {
      await signUp(email, password, {});
    } catch (_err) {
      return; // error handled by store
    }

    // Step 2: Create builder profile with chosen handle
    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      if (idToken) {
        const res = await fetch("/api/builder", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ handle, mode: "solo" }),
        });
        if (!res.ok) {
          // Handle may have been taken between check and submit — best-effort
          logger.warn("Builder profile create returned non-ok");
        }
      }
    } catch (err) {
      logger.error("Failed to create builder profile:", err);
      toast.error(
        "Account created, but profile setup had an issue. You can fix this from your dashboard.",
      );
    }

    router.push("/app");
  };

  return (
    <FocusShell
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Already have an account?{" "}
          <Link
            href="/signin"
            style={{ color: "#60A5FA" }}
            className="underline underline-offset-2 hover:no-underline"
          >
            Sign in &rarr;
          </Link>
        </p>
      }
    >
      <div className="mb-6 space-y-1.5">
        <h1 className="font-sans text-2xl font-bold tracking-tight text-foreground">
          Your work is the resume.
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Claim your project page. It builds itself.
        </p>
      </div>

      <LinkedInButton label="Sign up with LinkedIn" />

      <AuthDivider />

      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="space-y-4"
      >
        {error && (
          <div
            role="alert"
            className="rounded-button border border-[rgba(232,93,93,0.3)] bg-[rgba(232,93,93,0.08)] px-3.5 py-2.5"
          >
            <p className="text-[12px] text-destructive">{error}</p>
            {error.includes("already has an account") && (
              <Link
                href="/signin"
                className="mt-1 block text-[12px] font-medium underline underline-offset-2 hover:no-underline"
                style={{ color: "#60A5FA" }}
              >
                Go to sign in &rarr;
              </Link>
            )}
          </div>
        )}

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
          disabled={loading}
          error={emailError}
        />

        <div className="space-y-2">
          <AuthInput
            id="password"
            type={showPassword ? "text" : "password"}
            label="Password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            disabled={loading}
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="flex h-4 w-4 items-center justify-center text-foreground-secondary hover:text-foreground transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
              </button>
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

        <button
          type="submit"
          aria-label={
            loading ? "Creating project page" : "Create my project page"
          }
          disabled={!canSubmit}
          className="flex h-11 w-full items-center justify-center rounded-button bg-foreground text-[14px] font-medium text-background shadow-[0_4px_16px_rgba(59,130,246,0.15)] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Create my project page"
          )}
        </button>

        <p className="text-center text-[12px] text-muted-foreground">
          By creating an account, you agree to our{" "}
          <Link
            href="/legal/terms"
            className="underline underline-offset-2 hover:no-underline"
            style={{ color: "#60A5FA" }}
          >
            Terms
          </Link>{" "}
          and{" "}
          <Link
            href="/legal/privacy"
            className="underline underline-offset-2 hover:no-underline"
            style={{ color: "#60A5FA" }}
          >
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </FocusShell>
  );
}
