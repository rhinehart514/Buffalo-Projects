"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

import { MotionProvider } from "@/components/motion/MotionProvider";
import { SayToaster } from "@/components/patterns/Say/SayToaster";
import { Tooltip } from "@/components/ui/Tooltip";
import { useApplyOpened } from "@/week/useApplyOpened";

/** Signed in, an apply link opened lands on Your week; signed out, nothing. */
function ApplyOpened() {
  useApplyOpened();
  return null;
}

/**
 * Visual behavior retained by inherited public utilities without starting
 * auth, analytics, smooth scrolling, or the service worker on the cohort path.
 */
export function SurfaceProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      forcedTheme="light"
      enableSystem={false}
      storageKey="buffalo-theme"
    >
      <MotionProvider>
        <Tooltip.Provider>
          {children}
          <SayToaster />
          <ApplyOpened />
        </Tooltip.Provider>
      </MotionProvider>
    </ThemeProvider>
  );
}
