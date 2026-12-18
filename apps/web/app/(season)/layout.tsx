import type { ReactNode } from "react";

import { PublicMeasurement } from "@/components/common/PublicMeasurement";

/**
 * Pages that bring their own chrome on their own ground: the holiday card at
 * /releases draws its green nav on felt (canvas: Explore · Holiday card +
 * advent calendar), so it skips the public sidebar.
 */
export default function SeasonLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicMeasurement />
      <main id="main-content">{children}</main>
    </>
  );
}
