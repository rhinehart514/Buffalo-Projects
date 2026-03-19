import { Suspense } from "react";

import { SignUpScreen } from "./screen";

export const metadata = {
  title: "Sign Up — Buffalo Projects",
  description:
    "Create your free account. Start building, log milestones, and let opportunities find you.",
};

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
          <p className="text-white/50">Loading...</p>
        </div>
      }
    >
      <SignUpScreen />
    </Suspense>
  );
}
