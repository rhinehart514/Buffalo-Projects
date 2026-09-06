import type { ReactNode } from "react";

import { SurfaceProviders } from "../surface-providers";

import { PublicUtilityNav } from "./PublicUtilityNav";

import ConsentBanner from "@/components/common/ConsentBanner";
import { PublicAnalytics } from "@/components/common/PublicAnalytics";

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
      <div className="bp-system min-h-screen bg-[var(--bp-field)] text-[var(--bp-text)]">
        <PublicAnalytics />
        <ConsentBanner />
        <PublicUtilityNav />
        <div id="main-content">{children}</div>
      </div>
    </SurfaceProviders>
  );
}
