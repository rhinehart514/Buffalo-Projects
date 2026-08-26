import type { ReactNode } from "react";

import { AuthProviders } from "../auth-providers";

export default function CliLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className="bp-system min-h-screen">{children}</div>
    </AuthProviders>
  );
}
