import type { ReactNode } from "react";

/**
 * Layout for all /app/* routes.
 *
 * The first-run OnboardingTour carousel was removed: its "your AI will log work
 * for you" promise was an oversell, and the synthesis session (the new
 * onboarding wow moment) delivers that for real before a builder ever reaches
 * `/app`. First-run now simply lands on the project-centric record — no
 * carousel. The `onboardingCompleted` flag is still written at signup
 * (firebaseAuth / linkedin callback); nothing reads it now, so leaving it set
 * is harmless and keeps the signup write paths untouched.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
