"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { meetsPasswordRules, PASSWORD_RULE_HINT } from "@/auth/passwordPolicy";
import {
  AuthAlert,
  AuthAlertPresence,
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
} from "@/components/auth/FocusShell";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { FormPage } from "@/components/patterns/FormPage";
import { say } from "@/components/patterns/Say/say";
import { AlertCircle, Loader2 } from "@/icons";
import { auth } from "@/services/firebaseAuthClient";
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
        const res = await fetch(
          `/api/auth/join?token=${encodeURIComponent(token)}`,
        );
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
    if (!meetsPasswordRules(password)) {
      setError(`Password needs ${PASSWORD_RULE_HINT}.`);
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
      say({
        look: "toast",
        tone: "done",
        text: "You're in.",
        irreversible: true,
      });
      router.replace("/app");
    } catch (err) {
      logger.error("Failed to join:", err);
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <FormPage width="narrow">
        <div className="flex items-center justify-center gap-2 py-8">
          <Loader2 className="size-5 text-ink-2" />
          <p className="text-control text-ink-2">Validating invite…</p>
        </div>
      </FormPage>
    );
  }

  if (!tokenInfo) {
    return (
      <FormPage width="narrow">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-5 text-error-ink" strokeWidth={1.5} />
            <h1 className="text-body font-medium text-ink">
              This invite link has expired.
            </h1>
          </div>
          <p className="text-control text-ink-2">{error}</p>
          <div className="flex gap-3 pt-2">
            <AuthTextLink href="/beta" className="text-control">
              Join the waitlist
            </AuthTextLink>
            <AuthTextLink
              href="/signin"
              className="text-control text-ink-2 hover:text-ink"
            >
              Sign in
            </AuthTextLink>
          </div>
        </div>
      </FormPage>
    );
  }

  return (
    <FormPage
      width="narrow"
      fineprint={
        <p className="text-meta text-ink-2">Buffalo Projects · Free. Always.</p>
      }
    >
      <AuthHeader
        title={`Welcome, ${tokenInfo.name}.`}
        description="Set your password to create your account."
      />

      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <AuthAlertPresence>
          {error && (
            <AuthAlert>
              <p>{error}</p>
            </AuthAlert>
          )}
        </AuthAlertPresence>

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
    </FormPage>
  );
}
