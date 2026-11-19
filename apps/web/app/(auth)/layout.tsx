import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AuthProviders } from "../auth-providers";

import { PublicShellNav } from "@/components/public/PublicShellNav";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProviders>
      <div className="bp-system relative min-h-screen bg-background text-foreground selection:bg-primary/20">
        {/* The site's own bar, without search: here the page is the one task. */}
        <PublicShellNav search={false} />
        <main id="main-content" className="relative z-10">
          {children}
        </main>
      </div>
    </AuthProviders>
  );
}
