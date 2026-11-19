import type { ReactNode } from "react";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";
import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { PublicShellNav } from "@/components/public/PublicShellNav";
import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";

export default function PublicLayout({ children }: { children: ReactNode }) {
  // The ViewTransitions provider now lives once at the root layout (the journey
  // spine), so public pages share one transition context with /join and /app —
  // a record/project element morphs across group boundaries instead of cutting.
  return (
    // overflow-x-clip (not hidden) tames horizontal bleed WITHOUT creating a
    // scroll container — `hidden` would silently break `position: sticky`.
    <PublicThemeProvider className="bp-system relative flex min-h-screen flex-col overflow-x-clip bg-background text-foreground selection:bg-foreground/10">
      <PublicMeasurement />
      <PublicShellNav />
      {/* The offset clears the fixed nav at every width. Pages that want full-bleed under
          the nav opt out locally with -mt-[var(--bp-public-nav-offset)], the same contract as before. */}
      <main
        id="main-content"
        data-public-layout-main
        className="relative z-10 flex-1 overflow-x-clip pt-[var(--bp-public-nav-offset)] print:pt-0"
      >
        {children}
      </main>
      <PublicShellFooter />
    </PublicThemeProvider>
  );
}
