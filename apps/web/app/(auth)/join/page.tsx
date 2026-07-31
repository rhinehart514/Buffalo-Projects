import type { Metadata } from "next";
import { Suspense } from "react";

import { JoinScreen } from "./screen";

export const metadata: Metadata = {
  title: "Account handoff • Buffalo Projects",
  description:
    "Complete an existing Buffalo Projects invite or account handoff.",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-4 text-center text-foreground"
          role="status"
          aria-live="polite"
        >
          <span
            aria-hidden
            className="size-5 animate-spin rounded-full border-2 border-border border-t-foreground-secondary"
          />
          <p className="text-[14px] text-foreground-secondary">
            Preparing your account…
          </p>
        </div>
      }
    >
      <JoinScreen />
    </Suspense>
  );
}
