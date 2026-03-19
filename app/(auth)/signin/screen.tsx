"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, type FormEvent } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";

export function SignInScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, signIn, loading, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [timeoutError, setTimeoutError] = useState<string | null>(null);

  // Prefetch likely next destinations for instant navigation
  useEffect(() => {
    router.prefetch("/dashboard");
    router.prefetch("/dashboard/discover");
  }, [router]);

  // Redirect already-authenticated users
  useEffect(() => {
    if (user && !loading) {
      const redirect = searchParams.get("redirect");
      const destination: Route =
        redirect && redirect.startsWith("/") && !redirect.startsWith("//")
          ? (redirect as Route)
          : "/dashboard";
      router.replace(destination);
    }
  }, [user, loading, searchParams, router]);

  // Add timeout for loading state (5 seconds)
  useEffect(() => {
    if (loading) {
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
  }, [loading]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    setTimeoutError(null);

    try {
      await signIn(email, password);
      const raw = searchParams.get("redirect") || "/dashboard";
      const fallbackRoute: Route = "/dashboard";
      const safeRoute =
        raw.startsWith("/") && !raw.startsWith("//")
          ? (raw as Route)
          : fallbackRoute;
      router.replace(safeRoute);
    } catch {
      // handled by store
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b]">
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
              href="/curriculum"
              className="text-sm text-white/50 hover:text-white transition-colors"
            >
              Curriculum
            </Link>
            <Link
              href="/signup"
              className="text-sm font-medium text-white bg-blue-500 px-5 py-2 rounded-full hover:brightness-110 transition-all"
            >
              Sign up
            </Link>
          </div>
        </div>
      </nav>
      <div
        className="flex items-center justify-center px-4"
        style={{ minHeight: "calc(100vh - 73px)" }}
      >
        <div className="w-full max-w-lg rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 md:p-10">
          <div className="space-y-1 mb-6">
            <h3 className="font-display text-4xl font-bold tracking-tight text-white">
              Sign in
            </h3>
            <p className="text-sm text-white/50">
              Continue building your project.
            </p>
          </div>

          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <div className="space-y-4">
              {/* Error Alert */}
              {(error || timeoutError) && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
                  <p className="text-xs text-red-300">
                    {error || timeoutError}
                  </p>
                </div>
              )}

              {/* Email Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="text-xs font-semibold uppercase tracking-wider text-white/55"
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
                  className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 disabled:opacity-50"
                />
              </div>

              {/* Password Field */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="text-xs font-semibold uppercase tracking-wider text-white/55"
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
                          const { sendPasswordResetEmail } = await import(
                            "firebase/auth"
                          );
                          const { auth } = await import("@/services/firebase");
                          if (auth) {
                            await sendPasswordResetEmail(auth, email);
                            setResetSent(true);
                            toast.success(
                              "Password reset email sent. Check your inbox.",
                            );
                          }
                        } catch {
                          toast.error(
                            "Couldn't send reset email. Check the address and try again.",
                          );
                        }
                      })()
                    }
                    className="text-xs font-medium text-blue-400 transition-colors hover:text-blue-300"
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
                  className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 disabled:opacity-50"
                />
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 flex flex-col gap-4">
              <button
                type="submit"
                className="h-12 w-full rounded-lg bg-blue-500 text-base font-semibold text-white hover:brightness-110 transition-all disabled:opacity-50"
                disabled={loading}
              >
                {loading ? "Signing in\u2026" : "Sign in"}
              </button>

              <p className="text-center text-sm text-white/40">
                Don&apos;t have an account?{" "}
                <Link
                  href="/signup"
                  className="text-blue-400 hover:text-blue-300 transition-colors"
                >
                  Sign up free
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
