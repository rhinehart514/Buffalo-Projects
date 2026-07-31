import type { ReactNode } from "react";

import { PublicShellFooter } from "@/components/public/PublicShellFooter";
import { PublicShellNav } from "@/components/public/PublicShellNav";

export default function EventsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dark flex min-h-screen flex-col bg-black text-foreground">
      <PublicShellNav />
      <div className="flex-1 pt-14">{children}</div>
      <PublicShellFooter />
    </div>
  );
}
