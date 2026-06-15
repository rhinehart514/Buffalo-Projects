import type { ReactNode } from "react";

import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { PublicShellNav } from "@/components/public/PublicShellNav";
import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";

export default function PublicLayout({ children }: { children: ReactNode }) {
  // The ViewTransitions provider now lives once at the root layout (the journey
  // spine), so public pages share one transition context with /join and /app —
  // a record/project element morphs across group boundaries instead of cutting.
  return (
    // The theme provider owns the scope wrapper: it applies `.landing-light`
    // (light, the default) or `.dark` to this subtree, so every public page —
    // the landing AND every info page — resolves its semantic tokens to the
    // active register. The nav's toggle flips it via context.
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
