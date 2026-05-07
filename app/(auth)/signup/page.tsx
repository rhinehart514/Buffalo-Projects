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
        <div className="min-h-screen bg-background flex items-center justify-center">
          <p className="text-foreground-secondary">Loading...</p>
        </div>
      }
    >
      <SignUpScreen />
    </Suspense>
  );
}
