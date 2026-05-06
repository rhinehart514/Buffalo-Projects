import type { Metadata } from "next";
import { Suspense } from "react";

import { JoinScreen } from "./screen";

export const metadata: Metadata = {
  title: "Join • Buffalo Projects",
  description: "Set up your account and join Buffalo Projects.",
};

export const dynamic = "force-dynamic";

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-foreground-secondary">Loading...</p>
        </div>
      }
    >
      <JoinScreen />
    </Suspense>
  );
}
