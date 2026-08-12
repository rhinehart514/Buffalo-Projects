"use client";

import { ThemeProvider } from "next-themes";
import { ViewTransitions } from "next-view-transitions";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useEffect } from "react";
import type { ReactNode } from "react";

import AccessibilityProvider from "@/components/AccessibilityProvider";
import ConsentBanner from "@/components/common/ConsentBanner";
import { LenisProvider } from "@/components/LenisProvider";
import { LazyMotionProvider, MotionProvider } from "@/components/motion";
import { ServiceWorkerRegistration } from "@/components/pwa";
import { Toaster } from "@/components/ui/Toaster";
import { useAuthStore } from "@/stores/authStore";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const initialize = useAuthStore((state) => state.initialize);

  // Initialize auth when app loads
  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <ViewTransitions>
      <NuqsAdapter>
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
                <LenisProvider>
                  <ServiceWorkerRegistration />
                  <ConsentBanner />
                  {children}
                  <Toaster />
                </LenisProvider>
              </MotionProvider>
            </LazyMotionProvider>
          </AccessibilityProvider>
        </ThemeProvider>
      </NuqsAdapter>
    </ViewTransitions>
  );
}
