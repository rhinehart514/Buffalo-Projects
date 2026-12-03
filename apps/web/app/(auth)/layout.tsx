import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AuthProviders } from "../auth-providers";

import { PublicShell } from "@/components/public/PublicShell";
import { publicProfilesOpen } from "@/domain/publicProfiles";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Signing in and up sit in the site's own sidebar, the form one column in it. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className="bp-system flex min-h-dvh flex-col bg-canvas text-ink selection:bg-action/20">
        <PublicShell builders={publicProfilesOpen()}>
          <main id="main-content" className="relative z-10 flex-1">
            {children}
          </main>
        </PublicShell>
      </div>
    </AuthProviders>
  );
}
