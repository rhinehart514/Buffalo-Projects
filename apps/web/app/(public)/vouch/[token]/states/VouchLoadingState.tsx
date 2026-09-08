"use client";
import type { ReactNode } from "react";

import { Shell } from "../VouchShell";

import { FullPageLoader } from "@/components/status/FullPageLoader";
export function VouchLoadingState({ glow }: { glow: ReactNode }) {
  return (
    <Shell glow={glow}>
      <FullPageLoader message="Loading invitation" fullHeight={false} />
    </Shell>
  );
}
