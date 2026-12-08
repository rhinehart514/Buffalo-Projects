import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AuthProviders } from "../auth-providers";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function OAuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className="bp-system min-h-dvh">{children}</div>
    </AuthProviders>
  );
}
