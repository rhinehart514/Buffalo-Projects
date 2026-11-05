"use client";

import { m, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { Loader2 } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import {
  isCliAuthorizationCode,
  isCliCodeChallenge,
  isCliLoginState,
  safeCliCallbackUrl,
} from "@/lib/cliLogin";
import { getIdToken } from "@/lib/http/getIdToken";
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
    <main className="flex min-h-screen items-center bg-background px-5 py-12 text-foreground sm:px-6">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <Link
          href="/"
          data-brand-link
          className="focus-blue inline-flex min-h-11 w-fit items-center gap-2 rounded-control text-sm font-semibold text-foreground"
        >
          <BuffaloProjectsMark className="size-7" />
          <span>Buffalo Projects</span>
        </Link>
        <div className="flex flex-col gap-2">
          <p className="eyebrow-strong">Buffalo CLI</p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Connect your terminal.
          </h1>
          <p className="text-sm leading-6 text-foreground-secondary">
            This connects the terminal that opened this page without exposing
            its long-lived key in the browser URL.
          </p>
        </div>

        {!callbackUrl ||
        !isCliLoginState(state) ||
        !isCliCodeChallenge(codeChallenge) ? (
          <Surface variant="panel" radius="lg" padding="lg">
            <p className="text-sm leading-6 text-foreground-secondary">
              This login link is missing its local callback. Run{" "}
              <code className="rounded-input bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">
                buffalo login
              </code>{" "}
              again from your terminal.
            </p>
          </Surface>
        ) : loading && !authTimedOut ? (
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex items-center gap-2.5 text-sm text-foreground-secondary"
          >
            <Loader2 className="size-4" aria-hidden="true" />
            Checking your browser session...
          </Surface>
        ) : !user ? (
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col gap-4"
          >
            <p className="text-sm text-foreground-secondary">
              Sign in first to finish connecting the CLI.
            </p>
            <ButtonLink render={<Link href={signInHref} />} size="md">
              Sign in to continue
            </ButtonLink>
          </Surface>
        ) : status === "error" ? (
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col gap-4 border-destructive/40"
          >
            <p className="text-sm text-foreground-secondary">{error}</p>
            {callbackUrl && state ? (
              <ButtonLink
                href={callbackUrl.toString()}
                variant="secondary"
                size="md"
              >
                Return to terminal
              </ButtonLink>
            ) : null}
          </Surface>
        ) : status === "done" ? (
          <m.div
            variants={ANIMATIONS.emphasize.resolve(reduce)}
            initial="initial"
            animate="animate"
          >
            <Surface
              variant="panel"
              radius="lg"
              padding="lg"
              className="text-sm text-foreground-secondary"
            >
              Connected. Returning to your terminal...
            </Surface>
          </m.div>
        ) : (
          <Surface
            variant="panel"
            radius="lg"
            padding="lg"
            className="flex flex-col gap-4"
          >
            <p className="text-sm leading-6 text-foreground-secondary">
              This authorizes the terminal that started this login. Buffalo will
              return a short-lived code to that terminal; the long-lived CLI key
              is generated there and is never placed in this URL.
            </p>
            <Button
              type="button"
              size="md"
              status={status === "authorizing" ? "pending" : undefined}
              onClick={() => void authorize()}
            >
              Authorize this terminal
            </Button>
          </Surface>
        )}
      </div>
    </main>
  );
}
