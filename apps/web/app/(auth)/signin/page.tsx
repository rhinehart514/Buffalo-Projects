import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInScreen } from "./screen";

import { FocusShell } from "@/components/auth/FocusShell";
import { Loader2 } from "@/icons";

export const metadata: Metadata = {
  title: "Sign in • Buffalo Projects",
  description: "Sign in to your Buffalo Projects account.",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <FocusShell>
          <div
            className="flex items-center justify-center py-8"
            role="status"
            aria-live="polite"
            aria-label="Loading sign in form"
          >
            <Loader2 className="size-5 animate-spin text-foreground-secondary" />
          </div>
        </FocusShell>
      }
    >
      <SignInScreen />
    </Suspense>
  );
}
