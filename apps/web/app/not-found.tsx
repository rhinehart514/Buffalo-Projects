import type { Metadata } from "next";

import { NotFoundContent } from "./NotFoundContent";

import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";
import { PublicShell } from "@/shell/PublicShell";
import { PublicShellFooter } from "@/shell/PublicShellFooter";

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
      <PublicShell>
        <main id="main-content" className="flex flex-1 flex-col">
          <NotFoundContent />
        </main>
        <PublicShellFooter />
      </PublicShell>
    </PublicThemeProvider>
  );
}
