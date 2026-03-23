"use client";

import { signInWithCustomToken } from "firebase/auth";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, type FormEvent } from "react";
import { toast } from "sonner";

import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { auth } from "@/services/firebase";

function AuthNav() {
  return (
    <nav className="border-b border-white/[0.06] bg-[#09090b]/90 backdrop-blur-sm">
      <div className="flex items-center justify-between px-6 md:px-12 py-5">
        <Link
          href="/"
          className="text-sm font-mono text-white/50 tracking-wider hover:text-white/70 transition-colors"
        >
          Buffalo, NY
        </Link>
        <div className="flex items-center gap-6">
          <Link
            href="/signin"
            className="text-sm text-white/50 hover:text-white transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    </nav>
  );
}

interface TokenInfo {
  valid: boolean;
  email: string;
  name: string;
}

export function JoinScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setError(
        "No invite token provided. Check your email for the invite link.",
      );
      setLoading(false);
      return;
    }

    const validate = async () => {
      try {
        const res = await fetch(`/api/auth/join?token=${token}`);
        if (!res.ok) {
          const data = (await res.json()) as { error: string };
          setError(data.error || "Invalid or expired invite link.");
          setLoading(false);
          return;
        }
        const data = (await res.json()) as TokenInfo;
        setTokenInfo(data);
      } catch {
        setError("Failed to validate invite. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    void validate();
  }, [token]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    // Match server-side validation (route.ts requires uppercase, lowercase, digit)
    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError("Password must include uppercase, lowercase, and a number.");
      return;
    }

    setSubmitting(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch("/api/auth/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = (await res.json()) as { error: string };
        setError(data.error || "Failed to create account.");
        setSubmitting(false);
        return;
      }

      const { customToken } = (await res.json()) as { customToken: string };

      if (auth) {
        await signInWithCustomToken(auth, customToken);
        // Set session cookie for middleware auth guard
        document.cookie = `buffalo-auth=1; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax; Secure`;
      } else {
        setError("Authentication not available. Please try again.");
        setSubmitting(false);
        return;
      }

      toast.success("Account created! Welcome to Buffalo Projects.");
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Request timed out. Please try again.");
      } else {
        setError("Something went wrong. Please try again.");
      }
      setSubmitting(false);
    } finally {
      clearTimeout(timeout);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090b]">
        <AuthNav />
        <div
          className="flex items-center justify-center"
          style={{ minHeight: "calc(100vh - 73px)" }}
        >
          <p className="text-white/50">Validating invite...</p>
        </div>
      </div>
    );
  }

  if (!tokenInfo) {
    return (
      <div className="min-h-screen bg-[#09090b]">
        <AuthNav />
        <div className="mx-auto max-w-lg px-6 py-16 sm:py-24">
          <h1 className="text-3xl font-bold tracking-tight text-white mb-4">
            Invalid Invite
          </h1>
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
            <p className="text-sm text-red-300">{error}</p>
          </div>
          <div className="mt-6 flex gap-4">
            <a
              href="/apply"
              className="text-sm text-blue-400/70 hover:text-blue-400 transition-colors"
            >
              Apply for the next cohort →
            </a>
            <a
              href="/signin"
              className="text-sm text-white/40 hover:text-white/60 transition-colors"
            >
              Already have an account? Sign in
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b]">
      <AuthNav />
      <div className="mx-auto max-w-lg px-6 py-16 sm:py-24">
        <div className="mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white mb-3">
            Welcome, {tokenInfo.name}
          </h1>
          <p className="text-lg text-white/50">
            Set your password to join Buffalo Projects.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
              <p id="join-error" className="text-sm text-red-300">
                {error}
              </p>
            </div>
          )}

          <div className="space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-white/55">
              Email
            </label>
            <input
              type="email"
              value={tokenInfo.email}
              disabled
              className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white/60 disabled:opacity-60"
            />
          </div>

          <div className="space-y-4">
            <div className="space-y-3">
              <label
                htmlFor="password"
                className="text-xs font-semibold uppercase tracking-wider text-white/55"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={submitting}
                aria-invalid={!!error}
                aria-describedby={error ? "join-error" : undefined}
                className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 disabled:opacity-50"
              />
            </div>

            <div className="space-y-3">
              <label
                htmlFor="confirmPassword"
                className="text-xs font-semibold uppercase tracking-wider text-white/55"
              >
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                placeholder="••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={submitting}
                aria-invalid={!!error}
                aria-describedby={error ? "join-error" : undefined}
                className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 disabled:opacity-50"
              />
            </div>

            <PasswordStrengthIndicator
              password={password}
              showRequirements={true}
            />
          </div>

          <div className="pt-4">
            <button
              type="submit"
              className="h-14 w-full rounded-lg bg-blue-500 text-base font-semibold text-white hover:brightness-110 transition-all disabled:opacity-50"
              disabled={submitting}
            >
              {submitting ? "Creating account\u2026" : "Join Buffalo Projects"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
