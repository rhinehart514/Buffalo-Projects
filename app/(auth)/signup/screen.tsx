"use client";

import { getAuth } from "firebase/auth";
import Link from "next/link";
import { useState, useRef, useCallback, type FormEvent } from "react";
import { toast } from "sonner";

import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { suggestHandle, validateHandle } from "@/lib/handle";
import { useAuthStore } from "@/stores/authStore";

// ── SignUpScreen ────────────────────────────────────────────────────────

export function SignUpScreen() {
  const { signUp, loading, error, clearError } = useAuthStore();

  // Core fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Handle field state
  const [handle, setHandle] = useState("");
  const [handleTouched, setHandleTouched] = useState(false);
  const [handleError, setHandleError] = useState<string | null>(null);
  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [handleChecking, setHandleChecking] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  // ── Availability check ──────────────────────────────────────────────

  const checkHandleAvailability = useCallback(async (h: string) => {
    const validationError = validateHandle(h);
    if (validationError) {
      setHandleError(validationError);
      setHandleAvailable(null);
      setHandleChecking(false);
      return;
    }
    setHandleChecking(true);
    setHandleError(null);
    try {
      const res = await fetch(
        `/api/builder/handle-check?handle=${encodeURIComponent(h)}`,
      );
      const data = (await res.json()) as { available: boolean; error?: string };
      setHandleAvailable(data.available);
      setHandleError(
        data.available ? null : (data.error ?? "This handle is taken"),
      );
    } catch {
      setHandleError("Could not check availability");
      setHandleAvailable(null);
    } finally {
      setHandleChecking(false);
    }
  }, []);

  // ── Name change: auto-suggest handle ────────────────────────────────

  const onNameChange = (value: string) => {
    setName(value);
    if (!handleTouched) {
      const suggested = suggestHandle(value);
      setHandle(suggested);
      setHandleAvailable(null);
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (suggested.length >= 3) {
        debounceRef.current = setTimeout(
          () => void checkHandleAvailability(suggested),
          400,
        );
      }
    }
  };

  // ── Handle change: sanitize + debounce ──────────────────────────────

  const onHandleChange = (value: string) => {
    const sanitized = value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-{2,}/g, "-")
      .slice(0, 30);
    setHandle(sanitized);
    setHandleTouched(true);
    setHandleAvailable(null);
    setHandleError(null);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    if (sanitized.length >= 3) {
      debounceRef.current = setTimeout(
        () => void checkHandleAvailability(sanitized),
        400,
      );
    }
  };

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

    // Handle validation before submitting
    const handleValidationError = validateHandle(handle);
    if (handleValidationError) {
      setHandleError(handleValidationError);
      return;
    }

    // Step 1: Create Firebase Auth user
    try {
      await signUp(email, password, {
        firstName: name.split(" ")[0],
        lastName: name.split(" ").slice(1).join(" ") || undefined,
      });
    } catch {
      return; // error handled by authStore, displayed via `error` state
    }

    // Step 2: Create builder profile (best-effort — don't block redirect on failure)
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
        await fetch("/api/builder", {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ handle }),
        });
      }
    } catch {
      toast.error(
        "Account created, but profile setup had an issue. You can fix this from your dashboard.",
      );
    }

    toast.success("Welcome to Buffalo Projects. Let's build.");
    window.location.href = "/dashboard";
  };

  return (
    <div className="pt-16">
      <div
        className="flex items-center justify-center px-4"
        style={{ minHeight: "calc(100vh - 73px)" }}
      >
        <div className="w-full max-w-lg rounded-card border border-border bg-card p-8 md:p-10">
          <div className="space-y-1 mb-6">
            <h3 className="font-display text-4xl font-bold tracking-tight text-foreground">
              Start building
            </h3>
            <p className="text-sm text-muted-foreground">
              Create your free account. No invite needed.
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
                </div>
              )}

              {/* Name Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="name"
                  className="text-sm font-medium text-foreground"
                >
                  Name <span className="text-destructive/60">Required</span>
                </label>
                <input
                  id="name"
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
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
                  Email <span className="text-destructive/60">Required</span>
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
                  Password <span className="text-destructive/60">Required</span>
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

              {/* Handle Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="handle"
                  className="text-sm font-medium text-foreground"
                >
                  Handle <span className="text-destructive/60">Required</span>
                </label>
                <input
                  id="handle"
                  type="text"
                  placeholder="yourhandle"
                  value={handle}
                  onChange={(e) => onHandleChange(e.target.value)}
                  required
                  autoComplete="off"
                  disabled={loading}
                  maxLength={30}
                  aria-invalid={!!handleError || undefined}
                  aria-describedby="handle-feedback"
                  className="h-14 w-full rounded-input border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30 disabled:opacity-50"
                />
                <div id="handle-feedback" className="min-h-[1.25rem]">
                  {!handleChecking && !handleError && handle.length >= 3 && (
                    <p className="text-xs text-muted-foreground">
                      buffaloprojects.com/b/{handle}
                    </p>
                  )}
                  {handleChecking && (
                    <p className="text-xs text-muted-foreground">
                      Checking availability...
                    </p>
                  )}
                  {!handleChecking && handleError && (
                    <p className="text-xs text-destructive">{handleError}</p>
                  )}
                  {!handleChecking &&
                    handleAvailable === true &&
                    !handleError && (
                      <p className="text-xs text-success">
                        Available — buffaloprojects.com/b/{handle}
                      </p>
                    )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-4">
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-button bg-primary px-6 text-base font-medium text-primary-foreground hover:bg-primary-hover transition-colors disabled:opacity-50"
                disabled={loading}
              >
                {loading ? "Creating account\u2026" : "Create account"}
              </button>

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
        </div>
      </div>
    </div>
  );
}
