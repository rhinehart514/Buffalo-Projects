import type { ReactNode } from "react";

import { PublicShell } from "@/components/public/PublicShell";
import { publicProfilesOpen } from "@/domain/publicProfiles";

/**
 * Admin sits in the same sidebar as every other signed-in page, so an
 * operator moves between the record and its operations without a dead end.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <PublicShell builders={publicProfilesOpen()}>
      <main id="main-content" tabIndex={-1} className="min-w-0">
        {children}
      </main>
    </PublicShell>
  );
}
