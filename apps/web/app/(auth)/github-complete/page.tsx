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
        <p className="text-control text-ink-2">Opening your page…</p>
      </div>
    </FormPage>
  );
}

function GitHubCompleteInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destination =
    authReturnPath(searchParams.get("redirect")) ?? "/builders";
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
    void fetch("/api/auth/github/complete", { method: "POST" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("GitHub sign-in handoff is missing or expired");
        }
        return handoffSchema.parse(await response.json());
      })
      .then(({ customToken }) =>
        signInWithCustomToken(firebaseAuth, customToken),
      )
      .then(() => setSessionCookie(true))
      .then(() => router.replace(destination))
      .catch((error) => {
        logger.error("GitHub sign-in completion failed:", error);
        setFailed(true);
      });
  }, [destination, router]);

  if (failed) {
    return (
      <FormPage width="narrow">
        <AuthHeader
          title="Sign-in didn’t finish."
          description="Nothing was lost. Try GitHub again, or use your email."
        />
        <AuthTextLink href="/signin" className="inline-block text-control">
          Back to sign in &rarr;
        </AuthTextLink>
      </FormPage>
    );
  }
  return <Working />;
}

export default function GitHubCompletePage() {
  return (
    <Suspense fallback={<Working />}>
      <GitHubCompleteInner />
    </Suspense>
  );
}
