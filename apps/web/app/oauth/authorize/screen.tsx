"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Plate } from "@/components/ui/Plate";
import { Loader2 } from "@/icons";
import { authenticatedFetch } from "@/lib/http/clientFetch";
import { useAuthStore } from "@/stores/authStore";

const MAY = [
  "Read your projects",
  "Write updates to your projects",
  "Read your teams and fill in their columns",
] as const;

const NEVER = [
  "Publish anything",
  "Change who is on a project or a team",
  "See your password",
] as const;

const decisionSchema = z.object({
  redirect: z.string().optional(),
  error: z.string().optional(),
});

/**
 * One question, asked once: may this app work on your projects as you?
 * Yes mints an ordinary agent key under the app's name; no tells the app
 * you declined. Either way the person lands back in the app.
 */
export function AuthorizeScreen({
  clientName,
  returnsTo,
  query,
}: {
  clientName: string;
  returnsTo: string;
  query: string;
}) {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const [slow, setSlow] = useState(false);
  const [status, setStatus] = useState<
    "idle" | "allowing" | "declining" | "leaving" | "error"
  >("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) {
      return undefined;
    }
    const timeout = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timeout);
  }, [loading]);

  async function decide(allow: boolean) {
    setStatus(allow ? "allowing" : "declining");
    setError(null);
    try {
      const response = await authenticatedFetch(
        "/api/oauth/authorize",
        { method: "POST", body: JSON.stringify({ query, allow }) },
        { json: true },
      );
      if (!response) {
        throw new Error("Your session expired. Sign in again.");
      }
      const parsed = decisionSchema.safeParse(
        await response.json().catch(() => null),
      );
      const decision = parsed.success ? parsed.data : {};
      if (!response.ok || !decision.redirect) {
        throw new Error(decision.error ?? "Couldn't connect it. Try again.");
      }
      setStatus("leaving");
      window.location.assign(decision.redirect);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn't connect it.",
      );
      setStatus("error");
    }
  }

  const here = `/oauth/authorize?${query}`;
  const signInHref = `/signin?redirect=${encodeURIComponent(here)}`;
  const busy =
    status === "allowing" || status === "declining" || status === "leaving";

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
          <h1 className="text-title font-medium tracking-display text-ink md:text-page">
            Let {clientName} work on your projects?
          </h1>
          <p className="text-body leading-body text-ink-2">
            It acts as you, on the projects you&rsquo;re on. Afterwards you go
            back to {returnsTo}.
          </p>
        </div>

        {loading && !slow ? (
          <Plate radius="lg" padding="lg" className="flex items-center gap-2.5">
            <Loader2 className="size-4" aria-hidden="true" />
            <p className="text-body text-ink-2">Checking your session…</p>
          </Plate>
        ) : !user ? (
          <Plate radius="lg" padding="lg" className="flex flex-col gap-4">
            <p className="text-body text-ink-2">
              Sign in first, then you&rsquo;ll come straight back here.
            </p>
            <ButtonLink render={<Link href={signInHref} />} size="md">
              Sign in to continue
            </ButtonLink>
          </Plate>
        ) : status === "leaving" ? (
          <Plate radius="lg" padding="lg">
            <p className="text-body text-ink-2" role="status">
              Done. Taking you back to {returnsTo}…
            </p>
          </Plate>
        ) : (
          <Plate radius="lg" padding="lg" className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <p className="eyebrow-strong">It can</p>
                <ul className="flex flex-col gap-1 text-body text-ink">
                  {MAY.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="eyebrow-strong">It can&rsquo;t</p>
                <ul className="flex flex-col gap-1 text-body text-ink-2">
                  {NEVER.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-control leading-body text-ink-2">
              Signed in as {user.email ?? "you"}. It shows under Your agents in
              Settings as &ldquo;{clientName} (signed in)&rdquo;, and you can
              switch it off there any time.
            </p>
            {error ? (
              <p role="alert" className="text-body text-ink">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                size="md"
                status={status === "allowing" ? "pending" : "idle"}
                disabled={busy}
                onClick={() => void decide(true)}
              >
                Allow
              </Button>
              <Button
                type="button"
                size="md"
                variant="secondary"
                status={status === "declining" ? "pending" : "idle"}
                disabled={busy}
                onClick={() => void decide(false)}
              >
                Don&rsquo;t allow
              </Button>
            </div>
          </Plate>
        )}
      </div>
    </FormPage>
  );
}
