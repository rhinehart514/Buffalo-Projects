import type { ReactNode } from "react";

import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";

/**
 * A page someone opens from a link they were handed. It carries no site
 * navigation: the person came for one thing, and the page is only that.
 */
export default function LinkLayout({ children }: { children: ReactNode }) {
  return (
    <PublicThemeProvider className="bp-system min-h-screen bg-background text-foreground">
      <main id="main-content">{children}</main>
    </PublicThemeProvider>
  );
}
