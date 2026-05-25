import type { Metadata } from "next";
import { Suspense } from "react";

import { SignUpScreen } from "./screen";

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
        <div
          className="min-h-screen bg-background flex items-center justify-center px-4"
          role="status"
          aria-live="polite"
          aria-label="Loading sign up form"
        >
          <p className="text-foreground-secondary">Loading sign up form...</p>
        </div>
      }
    >
      <SignUpScreen />
    </Suspense>
  );
}
