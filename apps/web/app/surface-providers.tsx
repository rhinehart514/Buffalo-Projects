"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

import { MotionProvider } from "@/components/motion/MotionProvider";
import { SayToaster } from "@/components/patterns/Say/SayToaster";
import { Tooltip } from "@/components/ui/Tooltip";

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
        </Tooltip.Provider>
      </MotionProvider>
    </ThemeProvider>
  );
}
