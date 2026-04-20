"use client";

import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useEffect } from "react";
import type { ReactNode } from "react";

import AccessibilityProvider from "@/components/AccessibilityProvider";
import ConsentBanner from "@/components/common/ConsentBanner";
import { LazyMotionProvider, MotionProvider } from "@/components/motion";
import { ServiceWorkerRegistration } from "@/components/pwa";
import { Toaster } from "@/components/ui/sonner";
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
    <NuqsAdapter>
      <AccessibilityProvider>
        <LazyMotionProvider>
          <MotionProvider>
            <ServiceWorkerRegistration />
            <ConsentBanner />
            {children}
            <Toaster />
          </MotionProvider>
        </LazyMotionProvider>
      </AccessibilityProvider>
    </NuqsAdapter>
  );
}
