"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AuthAlert,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
  FocusShell,
} from "@/components/auth/FocusShell";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { AlertCircle, Loader2 } from "@/icons";
import { auth } from "@/services/firebase";
import { logger } from "@/utils/logger";

interface TokenInfo {
  valid: boolean;
  email: string;
  name: string;
}

export function JoinTokenInvite({ token }: { token: string }) {
  const router = useRouter();
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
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
      } catch (err) {
        logger.error("Failed to validate invite:", err);
        setError("Failed to validate invite. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    void validate();
  }, [token]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError(
        "Password must be at least 8 characters with uppercase and a number.",
      );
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
      if (auth) {
        await signInWithCustomToken(auth, customToken);
        await fetch("/api/auth/session", { method: "POST" });
      }
      toast.success("You're in.");
      router.replace("/app");
    } catch (err) {
      logger.error("Failed to join:", err);
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <FocusShell>
        <div className="flex items-center justify-center gap-2 py-8">
          <Loader2 className="size-5 animate-spin text-foreground-secondary" />
          <p className="text-[13px] text-foreground-secondary">
            Validating invite…
          </p>
        </div>
      </FocusShell>
    );
  }

  if (!tokenInfo) {
    return (
      <FocusShell>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle
              className="size-5 text-destructive"
              strokeWidth={1.5}
            />
            <h1 className="text-[16px] font-semibold text-foreground">
              This invite link has expired.
            </h1>
          </div>
          <p className="text-[13px] text-foreground-secondary">{error}</p>
          <div className="flex gap-3 pt-2">
            <AuthTextLink href="/signup" className="text-[13px]">
              Create an account
            </AuthTextLink>
            <AuthTextLink
              href="/signin"
              className="text-[13px] text-foreground-secondary hover:text-foreground"
            >
              Sign in
            </AuthTextLink>
          </div>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      cardClassName="border-border"
      fineprint={
        <p className="text-[12px] text-foreground-secondary">
          Buffalo Projects · Free. Always.
        </p>
      }
    >
      <div className="mb-6 flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Welcome, {tokenInfo.name}.
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Set your password to create your account.
        </p>
      </div>

      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {error && (
          <AuthAlert>
            <p>{error}</p>
          </AuthAlert>
        )}

        <AuthInput
          id="invite-email"
          type="email"
          label="Email"
          value={tokenInfo.email}
          readOnly
          disabled
        />

        <div className="flex flex-col gap-2">
          <AuthInput
            id="invite-password"
            type="password"
            label="Password"
            placeholder="Choose a strong password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            disabled={submitting}
          />
          <PasswordStrengthIndicator password={password} showRequirements />
        </div>

        <AuthSubmitButton
          aria-label={
            submitting
              ? "Creating account and joining"
              : "Create account and join"
          }
          disabled={submitting}
          isLoading={submitting}
        >
          Create account and join
        </AuthSubmitButton>
      </form>
    </FocusShell>
  );
}
