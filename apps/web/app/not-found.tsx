import type { Metadata } from "next";

import { NotFoundContent } from "./NotFoundContent";

import { PublicShell } from "@/components/public/PublicShell";
import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";
import { publicProfilesOpen } from "@/domain/publicProfiles";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Page not found | Buffalo Projects" },
  robots: { index: false, follow: false },
};

// A missing page renders in the public shell (bar, rail, footer) the way
// app/(public)/layout.tsx frames every public page, so the way out is the
// same navigation the person came from.
export default function NotFound() {
  return (
    <PublicThemeProvider className="bp-system relative flex min-h-dvh flex-col overflow-x-clip bg-canvas text-ink">
      <PublicShell builders={publicProfilesOpen()}>
        <main id="main-content" className="flex flex-1 flex-col">
          <NotFoundContent />
        </main>
        <PublicShellFooter />
      </PublicShell>
    </PublicThemeProvider>
  );
}
