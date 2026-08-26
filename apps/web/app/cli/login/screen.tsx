"use client";

import { m, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { Loader2 } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";

function safeCallbackUrl(value: string | null): URL | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    const isLocalHost =
      url.hostname === "127.0.0.1" ||
      url.hostname === "localhost" ||
      url.hostname === "::1";

    if (url.protocol !== "http:" || !isLocalHost) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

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

export function CliLoginScreen() {
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const [authTimedOut, setAuthTimedOut] = useState(false);
  const callbackUrl = useMemo(
    () => safeCallbackUrl(searchParams.get("callback")),
    [searchParams],
  );
  const state = searchParams.get("state");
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

  useEffect(() => {
    if ((loading && !authTimedOut) || !user || !callbackUrl || !state) {
      return;
    }

    if (authorizationStarted.current) {
      return;
    }

    authorizationStarted.current = true;
    let cancelled = false;
    const destination = callbackUrl;
    const loginState = state;

    async function authorize() {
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
          fetch("/api/builder/api-key", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
          }),
          "Could not create a CLI token in time. Try again.",
        );
        const data = (await response.json()) as {
          apiKey?: string;
          error?: string;
        };

        if (!response.ok || !data.apiKey) {
          throw new Error(data.error ?? "Could not create a CLI token.");
        }

        if (cancelled) {
          return;
        }

        destination.searchParams.set("token", data.apiKey);
        destination.searchParams.set("state", loginState);
        setStatus("done");
        window.location.assign(destination.toString());
      } catch (caught) {
        if (cancelled) {
          return;
        }

        const message =
          caught instanceof Error
            ? caught.message
            : "Could not connect the CLI.";
        setError(message);
        setStatus("error");

        if (callbackUrl && state) {
          const destination = new URL(callbackUrl.toString());
          destination.searchParams.set("error", message);
          destination.searchParams.set("state", state);
          window.location.assign(destination.toString());
        }
      }
    }

    void authorize();

    return () => {
      cancelled = true;
    };
  }, [authTimedOut, callbackUrl, loading, state, user]);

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
            This creates a local CLI token and returns it to the terminal that
            opened this page.
          </p>
        </div>

        {!callbackUrl || !state ? (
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
            <Button asChild size="md">
              <Link href={signInHref}>Sign in to continue</Link>
            </Button>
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
              <Button asChild variant="secondary" size="md">
                <a href={callbackUrl.toString()}>Return to terminal</a>
              </Button>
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
            className="flex items-center gap-2.5 text-sm text-foreground-secondary"
          >
            <Loader2 className="size-4" aria-hidden="true" />
            Creating your CLI token...
          </Surface>
        )}
      </div>
    </main>
  );
}
