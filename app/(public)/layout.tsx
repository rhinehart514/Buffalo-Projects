import type { ReactNode } from "react";

import { AdaptiveNav } from "@/components/unified/AdaptiveNav";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-[#111114] text-white selection:bg-blue-400/20">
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
