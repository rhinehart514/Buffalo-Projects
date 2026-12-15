"use client";

import { m, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Plate } from "@/components/ui/Plate";
import { Loader2 } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import {
  isCliAuthorizationCode,
  isCliCodeChallenge,
  isCliLoginState,
  safeCliCallbackUrl,
} from "@/lib/cliLogin";
import { getIdToken } from "@/lib/http/getIdToken";
import { ConsentCard } from "@/profile/agents/ConsentCard";
import { CLI_CONSENT } from "@/projectRecord/consentLines";
import { useAuthStore } from "@/stores/authStore";

async function withTimeout<T>(
  work: Promise<T>,
  message: string,
  timeoutMs = 10000,
): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      work,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

interface CliLoginResponse {
  authorizationCode?: string;
  error?: string;
}

function isCliLoginResponse(value: unknown): value is CliLoginResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  // SAFETY: this guard reads only the optional fields owned by the authorization response contract.
  const candidate = value as {
    authorizationCode?: unknown;
    error?: unknown;
  };
  return (
    (candidate.authorizationCode === undefined ||
      typeof candidate.authorizationCode === "string") &&
    (candidate.error === undefined || typeof candidate.error === "string")
  );
}

function responseField(
  value: CliLoginResponse | null,
  key: "authorizationCode" | "error",
): string | null {
  return value?.[key] ?? null;
}

/** Cancel: back to the terminal, which reads `error` as it does any refusal. */
function cancelHref(callbackUrl: URL, state: string): string {
  const destination = new URL(callbackUrl.toString());
  destination.searchParams.set("error", "Cancelled in the browser.");
  destination.searchParams.set("state", state);
  return destination.toString();
}

export function CliLoginScreen() {
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const [authTimedOut, setAuthTimedOut] = useState(false);
  const callbackUrl = useMemo(
    () => safeCliCallbackUrl(searchParams.get("callback")),
    [searchParams],
  );
  const state = searchParams.get("state");
  const codeChallenge = searchParams.get("code_challenge");
  const authorizationStarted = useRef(false);
  const [status, setStatus] = useState<
    "idle" | "authorizing" | "done" | "error"
  >("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) {
      setAuthTimedOut(false);
      return undefined;
    }

    const timeout = setTimeout(() => setAuthTimedOut(true), 8000);

    return () => clearTimeout(timeout);
  }, [loading]);

  const authorize = async () => {
    if (
      authorizationStarted.current ||
      !user ||
      !callbackUrl ||
      !isCliLoginState(state) ||
      !isCliCodeChallenge(codeChallenge)
    ) {
      return;
    }

    authorizationStarted.current = true;
    const loginState = state;
    const loginChallenge = codeChallenge;
    try {
      setStatus("authorizing");
      const idToken = await withTimeout(
        getIdToken(),
        "Your browser session took too long to respond. Sign in again.",
      );

      if (!idToken) {
        throw new Error("Your browser session expired. Sign in again.");
      }

      const response = await withTimeout(
        fetch("/api/builder/api-key/authorize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            codeChallenge: loginChallenge,
            redirectUri: callbackUrl.toString(),
            state: loginState,
          }),
        }),
        "Could not prepare CLI authorization in time. Try again.",
      );
      const rawData: unknown = await response.json().catch(() => null);
      const data = isCliLoginResponse(rawData) ? rawData : null;
      const authorizationCode = responseField(data, "authorizationCode");

      if (!response.ok || !isCliAuthorizationCode(authorizationCode)) {
        throw new Error(
          responseField(data, "error") ??
            "Could not prepare CLI authorization.",
        );
      }

      const destination = new URL(callbackUrl.toString());
      destination.searchParams.set("code", authorizationCode);
      destination.searchParams.set("state", loginState);
      setStatus("done");
      window.location.assign(destination.toString());
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "Could not connect the CLI.";
      setError(message);
      setStatus("error");

      const destination = new URL(callbackUrl.toString());
      destination.searchParams.set("error", message);
      destination.searchParams.set("state", loginState);
      window.location.assign(destination.toString());
    }
  };

  const reduce = useReducedMotion() ?? false;
  const redirect = `/cli/login?${searchParams.toString()}`;
  const signInHref = `/signin?redirect=${encodeURIComponent(redirect)}`;

  return (
    <FormPage width="narrow">
      <div className="flex flex-col gap-6">
        <Link
          href="/"
          data-brand-link
          className="focus-blue inline-flex min-h-11 w-fit items-center gap-2 rounded-control text-body font-medium text-ink"
        >
          <BuffaloProjectsMark className="size-7" />
          <span>Buffalo Projects</span>
        </Link>
        <div className="flex flex-col gap-2">
          <p className="eyebrow-strong">Buffalo CLI</p>
          <h1 className="text-title font-medium tracking-display text-ink md:text-page">
            Connect your terminal.
          </h1>
          <p className="text-body leading-body text-ink-2">
            This connects the terminal that opened this page without exposing
            its long-lived key in the browser URL.
          </p>
        </div>

        {!callbackUrl ||
        !isCliLoginState(state) ||
        !isCliCodeChallenge(codeChallenge) ? (
          <Plate radius="lg" padding="lg">
            <p className="text-body leading-body text-ink-2">
              This login link is missing its local callback. Run{" "}
              <code className="rounded-control bg-well px-1.5 py-0.5 font-sans text-control text-ink">
                buffalo login
              </code>{" "}
              again from your terminal.
            </p>
          </Plate>
        ) : loading && !authTimedOut ? (
          <Plate
            radius="lg"
            padding="lg"
            className="flex items-center gap-2.5 text-body text-ink-2"
          >
            <Loader2 className="size-4" aria-hidden="true" />
            Checking your browser session…
          </Plate>
        ) : !user ? (
          <Plate radius="lg" padding="lg" className="flex flex-col gap-4">
            <p className="text-body text-ink-2">
              Sign in first to finish connecting the CLI.
            </p>
            <ButtonLink render={<Link href={signInHref} />} size="md">
              Sign in to continue
            </ButtonLink>
          </Plate>
        ) : status === "error" ? (
          <Plate
            radius="lg"
            padding="lg"
            className="flex flex-col gap-4 border-error/40"
          >
            <p className="text-body text-ink-2">{error}</p>
            {callbackUrl && state ? (
              <ButtonLink
                href={callbackUrl.toString()}
                variant="secondary"
                size="md"
              >
                Return to terminal
              </ButtonLink>
            ) : null}
          </Plate>
        ) : status === "done" ? (
          <m.div
            variants={ANIMATIONS.emphasize.resolve(reduce)}
            initial="initial"
            animate="animate"
          >
            <Plate radius="lg" padding="lg" className="text-body text-ink-2">
              Connected. Returning to your terminal…
            </Plate>
          </m.div>
        ) : (
          <ConsentCard
            agent="Buffalo CLI"
            can={CLI_CONSENT.can}
            cannot={CLI_CONSENT.cannot}
            signedInAs={user.email ?? "you"}
            note="That is everything it gets: one key with all of it, nothing to pick. Only the terminal that opened this page receives a short-lived code; its key is made there and never placed in this address."
            actions={
              <>
                <Button
                  type="button"
                  size="md"
                  status={status === "authorizing" ? "pending" : undefined}
                  onClick={() => void authorize()}
                >
                  Allow
                </Button>
                <ButtonLink
                  href={cancelHref(callbackUrl, state)}
                  variant="secondary"
                  size="md"
                >
                  Cancel
                </ButtonLink>
              </>
            }
          />
        )}
      </div>
    </FormPage>
  );
}
