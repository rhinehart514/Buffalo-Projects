"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, type FormEvent } from "react";

import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui-next";
import { Input } from "@/components/ui-next";
import { auth } from "@/services/firebase";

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

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error: string };
        setError(data.error || "Failed to create account.");
        setSubmitting(false);
        return;
      }

      const { customToken } = (await res.json()) as { customToken: string };

      // Sign in with custom token
      if (auth) {
        await signInWithCustomToken(auth, customToken);
      }

      router.replace("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Validating invite...</p>
      </div>
    );
  }

  if (!tokenInfo) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-lg px-6 py-16 sm:py-24">
          <h1 className="text-3xl font-bold tracking-tight mb-4">
            Invalid Invite
          </h1>
          <Alert
            variant="destructive"
            className="border border-red-500/30 bg-red-500/10 text-red-200"
          >
            <AlertDescription>{error}</AlertDescription>
          </Alert>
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
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-lg px-6 py-16 sm:py-24">
        <div className="mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-3">
            Welcome, {tokenInfo.name}
          </h1>
          <p className="text-lg text-muted-foreground">
            Set your password to join Buffalo Projects Cohort 1.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
          {error && (
            <Alert
              variant="destructive"
              className="border border-red-500/30 bg-red-500/10 text-red-200"
            >
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Email
            </Label>
            <Input
              type="email"
              value={tokenInfo.email}
              disabled
              className="h-14 text-base opacity-60"
            />
          </div>

          <div className="space-y-4">
            <div className="space-y-3">
              <Label
                htmlFor="password"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={submitting}
                className="h-14 text-base"
              />
            </div>

            <div className="space-y-3">
              <Label
                htmlFor="confirmPassword"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Confirm password
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={submitting}
                className="h-14 text-base"
              />
            </div>

            <PasswordStrengthIndicator
              password={password}
              showRequirements={true}
            />
          </div>

          <div className="pt-4">
            <Button
              type="submit"
              className="h-14 w-full text-base font-semibold"
              disabled={submitting}
            >
              {submitting ? "Creating account…" : "Join Buffalo Projects"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
