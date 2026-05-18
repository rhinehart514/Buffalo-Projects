import type { Metadata } from "next";
import { Suspense } from "react";

import { CliLoginScreen } from "./screen";

export const metadata: Metadata = {
  title: "Connect Buffalo CLI • Buffalo Projects",
  description: "Authorize the Buffalo CLI from your browser.",
};

export const dynamic = "force-dynamic";

export default function CliLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-6 py-16 text-foreground">
          <p className="text-foreground-secondary">Preparing CLI login...</p>
        </main>
      }
    >
      <CliLoginScreen />
    </Suspense>
  );
}
