"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { useAuthStore } from "@/stores/authStore";

export function SignUpScreen() {
  const router = useRouter();
  const { signUp, loading, error, clearError } = useAuthStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();

    if (!name.trim()) {
      return;
    }

    try {
      await signUp(email, password, {
        firstName: name.split(" ")[0],
        lastName: name.split(" ").slice(1).join(" ") || undefined,
      });
      toast.success("Account created! Welcome to Buffalo Projects.");
      router.replace("/dashboard" as Route);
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
              href="/signin"
              className="text-sm text-white/50 hover:text-white transition-colors"
            >
              Sign in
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
              Start building
            </h3>
            <p className="text-sm text-white/50">
              Create your free account. No invite needed.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              void handleSubmit(e);
            }}
          >
            <div className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
                  <p className="text-xs text-red-300">{error}</p>
                </div>
              )}

              {/* Name Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="name"
                  className="text-xs font-semibold uppercase tracking-wider text-white/55"
                >
                  Name <span className="text-red-400/60">Required</span>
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
                  className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 disabled:opacity-50"
                />
              </div>

              {/* Email Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="text-xs font-semibold uppercase tracking-wider text-white/55"
                >
                  Email <span className="text-red-400/60">Required</span>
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
                  className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 disabled:opacity-50"
                />
              </div>

              {/* Password Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="text-xs font-semibold uppercase tracking-wider text-white/55"
                >
                  Password <span className="text-red-400/60">Required</span>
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
                  className="h-14 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-base text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 disabled:opacity-50"
                />
                <PasswordStrengthIndicator
                  password={password}
                  showRequirements={true}
                />
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-4">
              <button
                type="submit"
                className="h-12 w-full rounded-lg bg-blue-500 text-base font-semibold text-white hover:brightness-110 transition-all disabled:opacity-50"
                disabled={loading}
              >
                {loading ? "Creating account\u2026" : "Create account"}
              </button>

              <p className="text-center text-sm text-white/40">
                Already have an account?{" "}
                <Link
                  href="/signin"
                  className="text-blue-400 hover:text-blue-300 transition-colors"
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
