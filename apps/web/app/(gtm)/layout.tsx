import type { ReactNode } from "react";

import { SurfaceProviders } from "../surface-providers";

import { GtmUtilityNav } from "./GtmUtilityNav";

/**
 * Standalone public utilities own their full viewport without inheriting the
 * Public cohort landing-page shell. Inherited utilities keep only the visual
 * providers they use and link back to the current experience where useful.
 */
export default function GtmLayout({ children }: { children: ReactNode }) {
  return (
    <SurfaceProviders>
      <div className="dark min-h-screen bg-black text-white">
        <GtmUtilityNav />
        {children}
      </div>
    </SurfaceProviders>
  );
}
