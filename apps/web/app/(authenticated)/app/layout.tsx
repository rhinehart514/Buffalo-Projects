import type { ReactNode } from "react";

import { OnboardingTour } from "./components/OnboardingTour";

/**
 * Layout for all /app/* routes. Mounts the OnboardingTour here so it fires
 * for builders arriving at any /app/* path — including /app/[projectId] where
 * paste-first join routes after saving the record — not only on the /app root.
 * The tour's own guard (onboardingCompleted === false + localStorage marker)
 * keeps it idempotent; this layout only ensures it's in the tree.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <OnboardingTour />
    </>
  );
}
