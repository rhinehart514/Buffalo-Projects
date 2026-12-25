"use client";

import type { ReactNode } from "react";

import { MotionProvider } from "@/components/motion/MotionProvider";
import { SayToaster } from "@/components/patterns/Say/SayToaster";
import { Tooltip } from "@/components/ui/Tooltip";
import { useApplyOpened } from "@/week/useApplyOpened";

/** Signed in, an apply link opened lands on Saved; signed out, nothing. */
function ApplyOpened() {
  useApplyOpened();
  return null;
}

/**
 * What every page needs to draw: motion, tooltips and the toaster. It starts
 * neither sign-in nor analytics.
 */
export function SurfaceProviders({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <Tooltip.Provider>
        {children}
        <SayToaster />
        <ApplyOpened />
      </Tooltip.Provider>
    </MotionProvider>
  );
}
