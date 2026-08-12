import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

export default function VouchLayout({ children }: { children: ReactNode }) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
