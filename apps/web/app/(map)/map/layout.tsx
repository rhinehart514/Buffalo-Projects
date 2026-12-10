import type { ReactNode } from "react";
import { preconnect } from "react-dom";

import { SurfaceProviders } from "../../surface-providers";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";
import { PublicShell } from "@/components/public/PublicShell";
import { readPublicCounts } from "@/queries/readPublicCounts";

/**
 * The map (/map since 12/10), inside the same sidebar every public page has.
 * The map fills the window beside it, so there is no footer; its panel ends
 * with the links the footer would carry.
 */
export default async function PublicMapLayout({
  children,
}: {
  children: ReactNode;
}) {
  // The basemap style, tiles, glyphs, and sprites all load from this origin.
  preconnect("https://tiles.openfreemap.org", { crossOrigin: "anonymous" });
  const counts = await readPublicCounts();
  return (
    <SurfaceProviders>
      <div className="bp-system flex min-h-dvh flex-col bg-canvas text-ink">
        <PublicMeasurement />
        <PublicShell
          counts={{ jobs: counts.jobs, events: counts.eventsThisWeek }}
        >
          <main id="main-content" className="flex flex-1 flex-col">
            {children}
          </main>
        </PublicShell>
      </div>
    </SurfaceProviders>
  );
}
