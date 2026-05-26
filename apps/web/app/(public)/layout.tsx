import type { ReactNode } from "react";

import { PublicNav } from "@/components/unified/PublicNav";

const COMING_SOON_MODE = process.env["COMING_SOON_MODE"] === "true";

export default function PublicLayout({ children }: { children: ReactNode }) {
  if (COMING_SOON_MODE) {
    return (
      <main id="main-content" className="relative min-h-screen">
        {children}
      </main>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-muted/45 text-foreground selection:bg-foreground/10">
      <PublicNav />
      <main
        id="main-content"
        className="relative z-10 overflow-x-hidden pt-14 transition-opacity duration-200"
      >
        {children}
      </main>
    </div>
  );
}
