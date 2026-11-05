import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

import { publicPageMetadata } from "@/lib/publicPages";

export const metadata: Metadata = publicPageMetadata({
  title: "Vouch link",
  robots: { index: false, follow: false },
});

export default function VouchLayout({ children }: { children: ReactNode }) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
