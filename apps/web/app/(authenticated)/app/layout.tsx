import type { Metadata } from "next";
import type { ReactNode } from "react";

import { WorkspaceShell } from "./components/WorkspaceShell";

export const metadata: Metadata = {
  manifest: "/install.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Buffalo Projects",
  },
};

/**
 * Layout for all /app/* routes — the interior workspace.
 *
 * WorkspaceShell is the quiet persistent header. It lives in the layout so
 * navigation stays stable while route content changes.
 *
 * The first-run OnboardingTour carousel was removed earlier; first-run lands
 * straight on the workspace.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
