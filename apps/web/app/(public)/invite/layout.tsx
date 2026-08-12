import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

export default function InviteLayout({ children }: { children: ReactNode }) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
