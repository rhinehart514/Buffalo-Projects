import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { readPublicCounts } from "@/queries/readPublicCounts";

/**
 * Home is "Buffalo, this week" (12/10), inside the sidebar every public page
 * has, with the footer under it. The map it used to be lives at /map.
 */
export default async function HomeLayout({
  children,
}: {
  children: ReactNode;
}) {
  const counts = await readPublicCounts();
  return (
    <SurfaceProviders>
      <div className="bp-system flex min-h-dvh flex-col bg-canvas text-ink">
        <PublicMeasurement />
        <PublicShell
          counts={{ jobs: counts.jobs, events: counts.eventsThisWeek }}
        >
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <PublicShellFooter />
        </PublicShell>
      </div>
    </SurfaceProviders>
  );
}
