import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

import { publicPageMetadata } from "@/lib/publicPages";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Project invitation | Buffalo Projects" },
  description: "Private project invitation.",
  robots: { index: false, follow: false },
});

export default function InviteLayout({ children }: { children: ReactNode }) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
