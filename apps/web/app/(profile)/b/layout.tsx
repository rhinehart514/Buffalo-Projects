import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

export default function BuilderRecordLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <SurfaceProviders>{children}</SurfaceProviders>;
}
