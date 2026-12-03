"use client";
import { Shell } from "../VouchShell";

import { FullPageLoader } from "@/components/status/FullPageLoader";
export function VouchLoadingState() {
  return (
    <Shell>
      <FullPageLoader message="Loading invitation" fullHeight={false} />
    </Shell>
  );
}
