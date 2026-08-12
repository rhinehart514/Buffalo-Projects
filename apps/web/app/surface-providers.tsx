"use client";

import { ThemeProvider } from "next-themes";
import { ViewTransitions } from "next-view-transitions";
import type { ReactNode } from "react";

import AccessibilityProvider from "@/components/AccessibilityProvider";
import { LazyMotionProvider, MotionProvider } from "@/components/motion";
import { Toaster } from "@/components/ui/Toaster";

/**
 * Visual behavior retained by inherited public utilities without starting
 * auth, analytics, smooth scrolling, or the service worker on the cohort path.
 */
export function SurfaceProviders({ children }: { children: ReactNode }) {
  return (
    <ViewTransitions>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        forcedTheme="dark"
        enableSystem={false}
        storageKey="buffalo-theme"
      >
        <AccessibilityProvider>
          <LazyMotionProvider>
            <MotionProvider>
              {children}
              <Toaster />
            </MotionProvider>
          </LazyMotionProvider>
        </AccessibilityProvider>
      </ThemeProvider>
    </ViewTransitions>
  );
}
