import type { Metadata } from "next";
import { Suspense } from "react";

import { UnlockScreen } from "./screen";

export const metadata: Metadata = {
  title: "Enter code • Buffalo Projects",
  description: "Buffalo Projects is opening soon. Enter your code to get in.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function UnlockPage() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen bg-background flex items-center justify-center px-4"
          role="status"
          aria-live="polite"
          aria-label="Loading"
        >
          <p className="text-foreground-secondary">Loading…</p>
        </div>
      }
    >
      <UnlockScreen />
    </Suspense>
  );
}
