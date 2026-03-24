import type { ReactNode } from "react";

import { SmoothScroll } from "@/components/SmoothScroll";
import { AdaptiveNav } from "@/components/unified/AdaptiveNav";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dark relative min-h-screen bg-background text-foreground selection:bg-primary/20">
      <SmoothScroll />
      <AdaptiveNav />
      <main
        id="main-content"
        className="relative z-10 transition-opacity duration-200"
      >
        {children}
      </main>
    </div>
  );
}
