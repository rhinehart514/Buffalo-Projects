import { ViewTransitions } from "next-view-transitions";
import type { ReactNode } from "react";

import { PublicNav } from "@/components/unified/PublicNav";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <ViewTransitions>
      <div className="relative min-h-screen overflow-x-hidden bg-muted/45 text-foreground selection:bg-foreground/10">
        <PublicNav />
        <main
          id="main-content"
          className="relative z-10 overflow-x-hidden pt-14 transition-opacity duration-200"
        >
          {children}
        </main>
      </div>
    </ViewTransitions>
  );
}
