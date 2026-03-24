import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInScreen } from "./screen";

export const metadata: Metadata = {
  title: "Sign in • Buffalo Projects",
  description: "Access your Buffalo Projects workspace and continue building.",
};

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      }
    >
      <SignInScreen />
    </Suspense>
  );
}
