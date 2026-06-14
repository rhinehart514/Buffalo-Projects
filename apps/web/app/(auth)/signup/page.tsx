import type { Metadata } from "next";
import { Suspense } from "react";

import { SignUpScreen } from "./screen";

import { FocusShell } from "@/components/auth/FocusShell";
import { Loader2 } from "@/icons";

export const metadata: Metadata = {
  title: "Create a blank account • Buffalo Projects",
  description:
    "Create a blank Buffalo Projects account for redirects and invites. New public builders should start from /join.",
  robots: { index: false, follow: true },
};

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <FocusShell>
          <div
            className="flex items-center justify-center py-8"
            role="status"
            aria-live="polite"
            aria-label="Loading sign up form"
          >
            <Loader2 className="size-5 animate-spin text-foreground-secondary" />
          </div>
        </FocusShell>
      }
    >
      <SignUpScreen />
    </Suspense>
  );
}
