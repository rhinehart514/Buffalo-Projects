"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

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
          "Buffalo could not create a CLI token in time. Try again.",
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

  const redirect = `/cli/login?${searchParams.toString()}`;
  const signInHref = `/signin?redirect=${encodeURIComponent(redirect)}`;

  return (
    <main className="min-h-screen bg-background px-6 py-16 text-foreground">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-medium uppercase tracking-[0.08em] text-foreground-secondary">
            Buffalo CLI
          </p>
          <h1 className="text-3xl font-semibold tracking-normal">
            Connect your terminal.
          </h1>
          <p className="text-sm leading-6 text-foreground-secondary">
            Buffalo will create a local CLI token and return it to the terminal
            that opened this page.
          </p>
        </div>

        {!callbackUrl || !state ? (
          <div className="rounded-lg border border-border bg-card p-4 text-sm text-foreground-secondary">
            This login link is missing its local callback. Run{" "}
            <code className="rounded bg-muted px-1.5 py-0.5">
              buffalo login
            </code>{" "}
            again from your terminal.
          </div>
        ) : loading && !authTimedOut ? (
          <div className="rounded-lg border border-border bg-card p-4 text-sm text-foreground-secondary">
            Checking your browser session...
          </div>
        ) : !user ? (
          <div className="space-y-4 rounded-lg border border-border bg-card p-4">
            <p className="text-sm text-foreground-secondary">
              Sign in first, then Buffalo will finish connecting the CLI.
            </p>
            <Link
              href={signInHref}
              className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Sign in to continue
            </Link>
          </div>
        ) : status === "error" ? (
          <div className="space-y-4 rounded-lg border border-destructive/40 bg-card p-4">
            <p className="text-sm text-foreground-secondary">{error}</p>
            {callbackUrl && state ? (
              <a
                href={callbackUrl.toString()}
                className="inline-flex rounded-md border border-border px-4 py-2 text-sm font-medium"
              >
                Return to terminal
              </a>
            ) : null}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-card p-4 text-sm text-foreground-secondary">
            {status === "done"
              ? "Connected. Returning to your terminal..."
              : "Creating your CLI token..."}
          </div>
        )}
      </div>
    </main>
  );
}
