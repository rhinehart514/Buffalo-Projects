import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../surface-providers";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

/**
 * Standalone public utilities own their full viewport without inheriting the
 * Public cohort landing-page shell. Inherited utilities keep only the visual
 * providers they use and link back to the current experience where useful.
 */
export default function PublicUtilitiesLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <NuqsAdapter>
      <SurfaceProviders>
        <div className="bp-system flex min-h-dvh flex-col bg-canvas text-ink">
          <PublicMeasurement />
          <PublicShell builders={publicProfilesOpen()} counts={shellCounts()}>
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <PublicShellFooter />
          </PublicShell>
        </div>
      </SurfaceProviders>
    </NuqsAdapter>
  );
}

/** Open jobs and upcoming events, beside their places in the sidebar. */
function shellCounts() {
  const { counts } = getBuffaloNowProjection().data;
  return { jobs: counts.currentOpenings, events: counts.upcomingEvents };
}
