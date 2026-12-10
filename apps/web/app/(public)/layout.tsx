import type { ReactNode } from "react";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { readPublicCounts } from "@/queries/readPublicCounts";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  // The ViewTransitions provider now lives once at the root layout (the journey
  // spine), so public pages share one transition context with /join and /app —
  // a record/project element morphs across group boundaries instead of cutting.
  return (
    // overflow-x-clip (not hidden) tames horizontal bleed WITHOUT creating a
    // scroll container — `hidden` would silently break `position: sticky`.
    <PublicThemeProvider className="bp-system relative flex min-h-svh flex-col overflow-x-clip bg-canvas text-ink selection:bg-ink/10">
      <PublicMeasurement />
      {/* The shell clears its own bar at every width. Pages that want full-bleed
          under the bar opt out locally with -mt-[var(--layout-nav-offset)]. */}
      <PublicShell builders={publicProfilesOpen()} counts={await shellCounts()}>
        <main
          id="main-content"
          data-public-layout-main
          className="relative z-10 flex-1 overflow-x-clip"
        >
          {children}
        </main>
        <PublicShellFooter />
      </PublicShell>
    </PublicThemeProvider>
  );
}

/** Jobs today and events this week, beside their places in the sidebar. */
async function shellCounts() {
  const counts = await readPublicCounts();
  return { jobs: counts.jobs, events: counts.eventsThisWeek };
}
