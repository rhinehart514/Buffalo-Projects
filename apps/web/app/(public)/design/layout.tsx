import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DesignLabLayout({ children }: { children: ReactNode }) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
