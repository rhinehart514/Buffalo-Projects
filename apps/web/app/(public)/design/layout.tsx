import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

import "@/styles/buffalo-foundation.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DesignLabLayout({ children }: { children: ReactNode }) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
