import type { ReactNode } from "react";

import styles from "./layout.module.css";

import { PublicThemeProvider } from "@/components/public/PublicThemeProvider";

/**
 * A page someone opens from a link they were handed. It carries no site
 * navigation: the person came for one thing, and the page is only that.
 */
export default function LinkLayout({ children }: { children: ReactNode }) {
  return (
    <PublicThemeProvider className="bp-system text-ink">
      <div className={styles["frame"]}>
        <main id="main-content">{children}</main>
      </div>
    </PublicThemeProvider>
  );
}
