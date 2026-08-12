import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

export default function DevelopersLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
