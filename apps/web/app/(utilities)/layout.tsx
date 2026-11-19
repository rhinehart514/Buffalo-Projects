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
    <SurfaceProviders>
      <div className="bp-system flex min-h-screen flex-col bg-[var(--bp-field)] text-[var(--bp-text)]">
        <PublicMeasurement />
        <PublicShellNav position="sticky" />
        <div id="main-content" className="flex-1">
          {children}
        </div>
        <PublicShellFooter />
      </div>
    </SurfaceProviders>
  );
}
