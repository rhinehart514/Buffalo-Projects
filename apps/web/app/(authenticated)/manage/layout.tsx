import type { ReactNode } from "react";

import { PublicShellNav } from "@/components/public/PublicShellNav";

export default function ManagementLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <PublicShellNav position="sticky" material="workspace" />
      <div id="main-content">{children}</div>
    </>
  );
}
