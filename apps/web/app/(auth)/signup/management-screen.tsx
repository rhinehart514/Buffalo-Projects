"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import {
  AuthAlert,
  AuthAlertPresence,
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
  FocusShell,
} from "@/components/auth/FocusShell";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { useAuthStore } from "@/stores/authStore";

export function ManagementSignUpScreen({
  destination,
}: {
  destination: string;
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const signUp = useAuthStore((state) => state.signUp);
  const error = useAuthStore((state) => state.error);
  const clearError = useAuthStore((state) => state.clearError);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    if (user?.emailVerified) {router.push(destination);}
  }, [user, router, destination]);

  const validPassword =
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password);
  const canSubmit =
    name.trim().length > 0 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    validPassword &&
    !submitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    clearError();
    setSubmitting(true);
    try {
      await signUp(email, password, { firstName: name.trim() });
      setCreated(true);
    } catch {
      setSubmitting(false);
    }
  }

  if (created || (user && !user.emailVerified)) {
    return (
      <FocusShell>
        <EmailVerificationPrompt
          email={user?.email ?? email}
          onVerified={() => router.push(destination)}
        />
      </FocusShell>
    );
  }

  return (
    <FocusShell>
      <AuthHeader
        eyebrow="Resource access"
        title="Create an account to continue"
        description="This account identifies you when an Organization, Space, or Cohort grants access. It does not create a public profile or give you authority over a resource."
      />

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="flex flex-col gap-4"
      >
        <AuthAlertPresence>
          {error ? (
            <AuthAlert>
              <p>{error}</p>
            </AuthAlert>
          ) : null}
        </AuthAlertPresence>

        <AuthInput
          id="management-name"
          type="text"
          label="Your name"
          placeholder="How we should address you"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          disabled={submitting}
          required
        />
        <AuthInput
          id="management-email"
          type="email"
          label="Email"
          placeholder="you@example.org"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          disabled={submitting}
          required
        />
        <div className="flex flex-col gap-2">
          <AuthInput
            id="management-password"
            type="password"
            label="Password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            disabled={submitting}
            required
          />
          <PasswordStrengthIndicator
            password={password}
            showRequirements={false}
          />
        </div>

        <AuthSubmitButton
          disabled={!canSubmit}
          isLoading={submitting}
          loadingLabel="Creating account"
        >
          Create account
        </AuthSubmitButton>

        <p className="text-center text-[12px] text-foreground-secondary">
          By creating an account, you agree to our{" "}
          <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
          <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
        </p>
      </form>

      <p className="mt-5 text-center text-[12px] text-foreground-secondary">
        Already have an account?{" "}
        <AuthTextLink
          href={`/signin?redirect=${encodeURIComponent(destination)}`}
        >
          Sign in
        </AuthTextLink>
      </p>
    </FocusShell>
  );
}
