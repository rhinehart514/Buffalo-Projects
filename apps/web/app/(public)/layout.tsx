import type { Viewport } from "next";
import type { ReactNode } from "react";

import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { PublicShellNav } from "@/components/public/PublicShellNav";
import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";
import { PUBLIC_EDITORIAL } from "@/tokens";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: PUBLIC_EDITORIAL.canvas,
};

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    // The design-library front door owns its focused palette; other public
    // surfaces keep the inherited acquisition shell. This is route-owned.
    //
    // overflow-x-clip (not hidden) tames horizontal bleed WITHOUT creating a
    // scroll container — `hidden` would silently break `position: sticky`.
    <PublicThemeProvider className="relative flex min-h-screen flex-col overflow-x-clip bg-background text-foreground selection:bg-foreground/10">
      <PublicShellNav />
      {/* pt-14 clears the fixed nav (h-14). Pages that want full-bleed under
          the nav opt out locally with -mt-14, the same contract as before. */}
      <main
        id="main-content"
        className="relative z-10 flex-1 overflow-x-clip pt-14"
      >
        {children}
      </main>
      <PublicShellFooter />
    </PublicThemeProvider>
  );
}
