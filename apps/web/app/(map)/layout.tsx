import type { ReactNode } from "react";
import { preconnect } from "react-dom";

import { SurfaceProviders } from "../surface-providers";

import ConsentBanner from "@/components/common/ConsentBanner";
import { PublicAnalytics } from "@/components/common/PublicAnalytics";

/** The Map owns the viewport and its navigation; reading-page chrome is absent. */
export default function PublicMapLayout({ children }: { children: ReactNode }) {
  // The basemap style, tiles, glyphs, and sprites all load from this origin.
  preconnect("https://tiles.openfreemap.org", { crossOrigin: "anonymous" });
  return (
    <SurfaceProviders>
      <div className="bp-system min-h-screen">
        <PublicAnalytics />
        <ConsentBanner />
        <main id="main-content">{children}</main>
      </div>
    </SurfaceProviders>
  );
}
