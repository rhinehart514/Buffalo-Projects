"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import {
  AuthAlert,
  AuthAlertPresence,
  AuthInput,
  AuthInlineButton,
  AuthSubmitButton,
} from "@/components/auth/FocusShell";
import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { say } from "@/components/patterns/Say/say";
import { ButtonLink } from "@/components/ui/Button";
import { recallDoorEmail } from "@/emailDoor/client";
import { DoorMoment } from "@/emailDoor/DoorMoment";
import { DoorTextAction, EmailDoorField } from "@/emailDoor/EmailDoorField";
import { Github } from "@/icons";
import { SourceMark } from "@/icons/SourceMark";
import { authContext } from "@/lib/authContext";
import { authReturnPath } from "@/lib/authReturnPath";
import { setSessionCookie } from "@/lib/http/sessionCookie";
import {
  isResourceAccessRedirect,
  requiresVerifiedResourceAccess,
} from "@/lib/resourceAccessRedirect";
import { signInErrorMessage } from "@/lib/signInErrors";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { authService } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

export function SignInScreen({
  offerClaude = false,
}: {
  /** Continue with Claude leads: the door is set up and open to this person. */
  offerClaude?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const signIn = useAuthStore((state) => state.signIn);
  const authLoading = useAuthStore((state) => state.loading);
  const error = useAuthStore((state) => state.error);
  const clearError = useAuthStore((state) => state.clearError);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [timeoutError, setTimeoutError] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Show sign-in errors (LinkedIn OAuth, re-auth prompts) via toast. Only
  // fixed messages for known codes are shown; query text is never rendered.
  const oauthError = signInErrorMessage(searchParams.get("error"));
  useEffect(() => {
    if (oauthError) {
      say({
        look: "toast",
        tone: "failed",
        text: oauthError,
        irreversible: true,
      });
    }
  }, [oauthError]);

  const [forwardFailed, setForwardFailed] = useState(false);
  const redirectParam = searchParams.get("redirect");
  useEffect(() => {
    if (!user || authLoading) {
      return undefined;
    }
    // With nowhere to return to, a signed-in person lands on their profile.
    const destination = authReturnPath(redirectParam) ?? "/app";
    if (requiresVerifiedResourceAccess(destination) && !user.emailVerified) {
      return undefined;
    }
    // The middleware lets /app through on the navigation cookie, which can be
    // missing while Firebase still has the person (expired, cleared, or a
    // write that failed). Set it before going, or /app sends them back here.
    let cancelled = false;
    setSessionCookie(true)
      .then(() => {
        if (!cancelled) {
          router.replace(destination);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setForwardFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, redirectParam, router]);

  useEffect(() => {
    if (submitting && hasSubmitted) {
      const timeout = setTimeout(() => {
        setTimeoutError(
          "Sign-in is taking longer than usual. Check your connection and try again.",
        );
      }, 5000);
      return () => clearTimeout(timeout);
    } else {
      setTimeoutError(null);
      return undefined;
    }
  }, [submitting, hasSubmitted]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      return;
    }

    clearError();
    setTimeoutError(null);
    setHasSubmitted(true);
    setSubmitting(true);

    try {
      await signIn(email, password);
      // The resolved user effect owns navigation, including verification gates.
      setSubmitting(false);
    } catch (_err) {
      // handled by store
      setSubmitting(false);
    }
  };

  const clearAttemptFeedback = () => {
    if (hasSubmitted) {
      setHasSubmitted(false);
    }
    if (timeoutError) {
      setTimeoutError(null);
    }
    if (error) {
      clearError();
    }
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    clearAttemptFeedback();
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    clearAttemptFeedback();
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      say({
        look: "toast",
        tone: "failed",
        text: "Enter your email first, then click forgot password.",
        irreversible: true,
      });
      return;
    }
    try {
      await authService.resetPassword(email);
      setResetSent(true);
      say({
        look: "toast",
        tone: "done",
        text: "Password reset email sent. Check your inbox.",
        irreversible: true,
      });
    } catch (err) {
      logger.error("Failed to authService:", err);
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn't send reset email. Check the address and try again.",
        irreversible: true,
      });
    }
  };

  const showSubmittedError = hasSubmitted && !submitting && Boolean(error);
  const isCredentialError = error === "Invalid email or password";
  const passwordError =
    showSubmittedError && isCredentialError
      ? "Incorrect email or password."
      : null;
  const formError =
    showSubmittedError && error && !isCredentialError ? error : timeoutError;
  const liveMessage = passwordError
    ? "Sign in failed. Incorrect email or password."
    : formError;
  const redirect = authReturnPath(searchParams.get("redirect"));
  const isManagementAccess = isResourceAccessRedirect(redirect);
  const context = authContext(redirect);
  // Coming back to Saved: someone keeping jobs and events, so the door speaks
  // to that and leads with email.
  const forSaved = returnsToSaved(redirect);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const linkedInHref = redirect
    ? `/api/auth/linkedin?redirect=${encodeURIComponent(redirect)}`
    : "/api/auth/linkedin";
  // GitHub is the door for builders: it signs in or makes the Builder.
  const gitHubHref = redirect
    ? `/api/auth/github?redirect=${encodeURIComponent(redirect)}`
    : "/api/auth/github";
  const claudeHref = redirect
    ? `/api/auth/claude?redirect=${encodeURIComponent(redirect)}`
    : "/api/auth/claude";
  const claudeLeads = offerClaude && !isManagementAccess && !linkSent;

  if (
    user &&
    !user.emailVerified &&
    !authLoading &&
    requiresVerifiedResourceAccess(redirect) &&
    redirect
  ) {
    return (
      <FormPage width="narrow">
        <EmailVerificationPrompt
          email={user.email}
          onVerified={() => router.push(redirect)}
        />
      </FormPage>
    );
  }

  // Already signed in: say where they're going instead of flashing the form.
  if (user && !forwardFailed) {
    return (
      <FormPage width="narrow">
        <p role="status" className="text-body text-ink-2">
          Opening your work…
        </p>
      </FormPage>
    );
  }

  return (
    <DoorMoment
      title={
        isManagementAccess
          ? context.title
          : passwordOpen && !linkSent
            ? "Sign in with your password."
            : forSaved
              ? "Sign in to keep what you save."
              : "Sign in or start a project."
      }
      lead={
        isManagementAccess
          ? context.description
          : passwordOpen && !linkSent
            ? null
            : forSaved
              ? "Save jobs and events and see what’s new for them. One email link, no password."
              : claudeLeads
                ? "Use your Claude account and you’re back in Claude in a moment. Or use your email: one link, no password."
                : "Continue with GitHub and your repositories line up as projects. Or use your email: one link, no password."
      }
      aside={
        linkSent ? null : (
          <>
            {forSaved || claudeLeads ? (
              <DoorTextAction href={gitHubHref}>
                Continue with GitHub
              </DoorTextAction>
            ) : null}
            {!isManagementAccess ? (
              <DoorTextAction href={linkedInHref}>
                Continue with LinkedIn
              </DoorTextAction>
            ) : null}
            <DoorTextAction
              expanded={passwordOpen}
              onClick={() => {
                if (!passwordOpen && !email) {
                  setEmail(recallDoorEmail());
                }
                setPasswordOpen((open) => !open);
              }}
            >
              {passwordOpen ? "Email me a link instead" : "Use a password"}
            </DoorTextAction>
          </>
        )
      }
    >
      {user && forwardFailed ? (
        <AuthAlert>
          Couldn&rsquo;t open your work. Check your connection, then reload this
          page.
        </AuthAlert>
      ) : null}
      {/* One email field at a time: the password form replaces the door. */}
      {passwordOpen && !linkSent ? (
        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="flex flex-col gap-4"
        >
          <AuthAlertPresence>
            {formError && (
              <AuthAlert>
                <p>{formError}</p>
              </AuthAlert>
            )}
          </AuthAlertPresence>

          <AuthInput
            id="email"
            type="email"
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => handleEmailChange(e.target.value)}
            required
            autoComplete="email"
            disabled={!mounted || submitting}
          />

          <AuthInput
            id="password"
            type="password"
            label="Password"
            labelRightSlot={
              <AuthInlineButton onClick={() => void handleForgot()}>
                {resetSent ? "Reset email sent" : "Forgot password?"}
              </AuthInlineButton>
            }
            placeholder="Password"
            value={password}
            onChange={(e) => handlePasswordChange(e.target.value)}
            required
            autoComplete="current-password"
            disabled={!mounted || submitting}
            error={passwordError}
          />

          {/* Visually-hidden live region for screen readers */}
          <div aria-live="polite" className="sr-only">
            {liveMessage ?? ""}
          </div>

          <AuthSubmitButton
            aria-label={submitting ? "Signing in" : "Sign in"}
            disabled={!mounted || submitting}
            isLoading={submitting}
            loadingLabel="Signing in"
          >
            Sign in
          </AuthSubmitButton>
        </form>
      ) : (
        <div className="flex flex-col items-start gap-3">
          {/* Claiming an Organization needs an account, not a Builder. */}
          {claudeLeads ? (
            <>
              <ButtonLink href={claudeHref}>
                <SourceMark source="claude" />
                Continue with Claude
              </ButtonLink>
              <p className="text-control text-ink-3">
                New here? It makes your free account. By continuing you agree to
                our{" "}
                <Link href="/legal/terms" className="underline">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/legal/privacy" className="underline">
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          ) : isManagementAccess || linkSent || forSaved ? null : (
            <ButtonLink href={gitHubHref}>
              <Github aria-hidden="true" />
              Continue with GitHub
            </ButtonLink>
          )}
          <EmailDoorField
            startOpen={isManagementAccess || forSaved}
            showLabel={isManagementAccess}
            quiet={!isManagementAccess && !forSaved}
            returnTo={redirect ?? "/app"}
            actionLabel="Continue with email"
            onSent={() => setLinkSent(true)}
          />
        </div>
      )}
    </DoorMoment>
  );
}

/** Whether sign-in returns to Saved, by its address or one it had before. */
function returnsToSaved(redirect: string | null): boolean {
  if (!redirect) {
    return false;
  }
  const url = new URL(redirect, PUBLIC_SITE_URL);
  return (
    /^\/(?:saved|week)(?:\/|$)/u.test(url.pathname) ||
    (url.pathname === "/map" && url.searchParams.get("saved") === "1")
  );
}
