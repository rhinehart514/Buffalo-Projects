import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInScreen } from "./screen";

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
        <div
          className="min-h-screen bg-background flex items-center justify-center px-4"
          role="status"
          aria-live="polite"
          aria-label="Loading sign in form"
        >
          <p className="text-foreground-secondary">Loading sign in form...</p>
        </div>
      }
    >
      <SignInScreen />
    </Suspense>
  );
}
