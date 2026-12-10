import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../surface-providers";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { readPublicCounts } from "@/queries/readPublicCounts";

/**
 * Standalone public utilities own their full viewport without inheriting the
 * Public cohort landing-page shell. Inherited utilities keep only the visual
 * providers they use and link back to the current experience where useful.
 */
export default async function PublicUtilitiesLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <NuqsAdapter>
      <SurfaceProviders>
        <div className="bp-system flex min-h-dvh flex-col bg-canvas text-ink">
          <PublicMeasurement />
          <PublicShell
            builders={publicProfilesOpen()}
            counts={await shellCounts()}
          >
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

/** Jobs today and events this week, beside their places in the sidebar. */
async function shellCounts() {
  const counts = await readPublicCounts();
  return { jobs: counts.jobs, events: counts.eventsThisWeek };
}
