import type { ReactNode } from "react";

import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";

/**
 * A page someone opens from a link they were handed. It carries no site
 * navigation: the person came for one thing, and the page is only that.
 * With no nav above it, a page bar sticks to the very top.
 */
export default function LinkLayout({ children }: { children: ReactNode }) {
  return (
    <PublicThemeProvider className="bp-system min-h-dvh bg-canvas text-ink [--layout-nav-offset:0px]">
      <main id="main-content">{children}</main>
    </PublicThemeProvider>
  );
}
