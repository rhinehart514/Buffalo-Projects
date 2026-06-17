import type { ReactNode } from "react";

import { WorkspaceShell } from "./components/WorkspaceShell";

/**
 * Layout for all /app/* routes — the interior workspace.
 *
 * WorkspaceShell is the persistent chrome (icon rail + project list + dusk
 * theme). It lives in the layout (not each page) so it never re-animates across
 * navigations; only the content inside animates, via the sibling template.tsx.
 * Each page supplies just its own content (the project page its center+record,
 * the home its studio, settings its panels).
 *
 * The first-run OnboardingTour carousel was removed earlier; first-run lands
 * straight on the workspace.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
