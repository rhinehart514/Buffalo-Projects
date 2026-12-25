"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { useHandoffSignIn, type HandoffDoor } from "./useHandoffSignIn";

import { AuthHeader, AuthTextLink } from "@/components/auth/FocusShell";
import { FormPage } from "@/components/patterns/FormPage";
import { Loader2 } from "@/icons";
import { authReturnPath } from "@/lib/authReturnPath";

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
  /** The provider that sent the person here, named again if it failed. */
  door: HandoffDoor;
}

function HandoffInner({ door }: HandoffProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destination = authReturnPath(searchParams.get("redirect")) ?? "/app";
  const state = useHandoffSignIn(door);
  useEffect(() => {
    if (state === "signedIn") {
      router.replace(destination);
    }
  }, [destination, router, state]);

  if (state === "failed") {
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
