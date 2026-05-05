import type { ReactNode } from "react";

import { SmoothScroll } from "@/components/SmoothScroll";
import { PublicNav } from "@/components/unified/PublicNav";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-glass-fill text-foreground selection:bg-primary/20">
      <SmoothScroll />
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
