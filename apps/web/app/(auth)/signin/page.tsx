import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInScreen } from "./screen";

import { FormPage } from "@/components/patterns/FormPage";
import { Loader2 } from "@/icons";
import { authReturnPath } from "@/lib/authReturnPath";
import { isClaudeConnectorReturn, offerClaudeDoor } from "@/lib/claudeDoor";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Buffalo Projects account.",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { redirect } = await searchParams;
  const offerClaude = offerClaudeDoor(
    isClaudeConnectorReturn(authReturnPath([redirect].flat()[0] ?? null)),
  );
  return (
    <Suspense
      fallback={
        <FormPage width="narrow">
          <div
            className="flex items-center justify-center py-8"
            role="status"
            aria-live="polite"
            aria-label="Loading sign in form"
          >
            <Loader2 className="size-5 text-ink-2" />
          </div>
        </FormPage>
      }
    >
      <SignInScreen offerClaude={offerClaude} />
    </Suspense>
  );
}
