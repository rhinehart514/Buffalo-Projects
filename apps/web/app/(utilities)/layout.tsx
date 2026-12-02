import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../surface-providers";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";
import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { PublicShellNav } from "@/components/public/PublicShellNav";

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
          <PublicShellNav position="sticky" />
          <div id="main-content" className="flex-1">
            {children}
          </div>
          <PublicShellFooter />
        </div>
      </SurfaceProviders>
    </NuqsAdapter>
  );
}
