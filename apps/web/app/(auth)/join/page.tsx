import type { Metadata } from "next";
import { Suspense } from "react";

import { JoinScreen } from "./screen";

export const metadata: Metadata = {
  title: "Join",
  description:
    "Start with your email. One link makes your Buffalo Projects account.",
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
          className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-canvas px-4 text-center text-ink"
          role="status"
          aria-live="polite"
        >
          <span aria-hidden className="size-2 rounded-full bg-ink-2" />
          <p className="text-body text-ink-2">Preparing your account…</p>
        </div>
      }
    >
      <JoinScreen />
    </Suspense>
  );
}
