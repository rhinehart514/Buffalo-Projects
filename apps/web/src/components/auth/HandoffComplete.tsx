"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { z } from "zod";

import { AuthHeader, AuthTextLink } from "@/components/auth/FocusShell";
import { FormPage } from "@/components/patterns/FormPage";
import { Loader2 } from "@/icons";
import { authReturnPath } from "@/lib/authReturnPath";
import { setSessionCookie } from "@/lib/http/sessionCookie";
import AnalyticsService from "@/services/analyticsService";
import { auth } from "@/services/firebaseAuthClient";
import { logger } from "@/utils/logger";

const handoffSchema = z.object({ customToken: z.string().min(1) });

function Working() {
  return (
    <FormPage width="narrow">
      <div
        className="flex flex-col items-center justify-center gap-4 py-8"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="size-5 text-ink-2" />
        <p className="text-control text-ink-2">Opening your projects…</p>
      </div>
    </FormPage>
  );
}

interface HandoffProps {
  /** The door's one-time POST that returns the custom token. */
  endpoint: string;
  /** The door's name, for the retry line: "Try GitHub again". */
  door: string;
}

function HandoffInner({ endpoint, door }: HandoffProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destination = authReturnPath(searchParams.get("redirect")) ?? "/app";
  const [failed, setFailed] = useState(false);
  // The handoff is single use: a second run would find the cookie spent.
  const started = useRef(false);

  // The HTTP-only callback cookie keeps the custom token out of the URL.
  useEffect(() => {
    const firebaseAuth = auth;
    if (!firebaseAuth) {
      setFailed(true);
      return;
    }
    if (started.current) {
      return;
    }
    started.current = true;
    void fetch(endpoint, { method: "POST" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`${door} sign-in handoff is missing or expired`);
        }
        return handoffSchema.parse(await response.json());
      })
      .then(({ customToken }) =>
        signInWithCustomToken(firebaseAuth, customToken),
      )
      .then(({ user }) => {
        AnalyticsService.signedIn(door.toLowerCase(), user);
        return setSessionCookie(true);
      })
      .then(() => router.replace(destination))
      .catch((error) => {
        logger.error(`${door} sign-in completion failed:`, error);
        setFailed(true);
      });
  }, [destination, door, endpoint, router]);

  if (failed) {
    return (
      <FormPage width="narrow">
        <AuthHeader
          title="Sign-in didn’t finish."
          description={`Nothing was lost. Try ${door} again, or use your email.`}
        />
        <AuthTextLink href="/signin" className="inline-block text-control">
          Back to sign in &rarr;
        </AuthTextLink>
      </FormPage>
    );
  }
  return <Working />;
}

/** Where a provider door lands: sign in with its handoff, then go on. */
export function HandoffComplete(props: HandoffProps) {
  return (
    <Suspense fallback={<Working />}>
      <HandoffInner {...props} />
    </Suspense>
  );
}
