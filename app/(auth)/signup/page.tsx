import { Suspense } from "react";

import { SignUpScreen } from "./screen";

export const metadata = {
  title: "Join Buffalo Projects",
  description:
    "Create your page. Add what you're building. Start getting seen by people and opportunities in WNY.",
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
