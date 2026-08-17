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
      <div className="min-h-screen bg-[#f7f6f2] text-[#101522]">
        <PublicAnalytics />
        <ConsentBanner />
        <PublicUtilityNav />
        {children}
      </div>
    </SurfaceProviders>
  );
}
