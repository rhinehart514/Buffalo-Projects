import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

export const metadata: Metadata = {
  title: "Vouch link | Buffalo Projects",
  robots: { index: false, follow: false },
};

export default function VouchLayout({ children }: { children: ReactNode }) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
