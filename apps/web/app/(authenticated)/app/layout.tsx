import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  manifest: "/install.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Buffalo Projects",
  },
};

/**
 * Layout for all /app/* routes — the interior workspace.
 *
 * The authenticated parent owns navigation for both personal and managed work.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return children;
}
