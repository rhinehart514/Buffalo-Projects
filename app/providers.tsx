"use client";

import type { ReactNode } from "react";

import AccessibilityProvider from "@/components/AccessibilityProvider";
import ConsentBanner from "@/components/common/ConsentBanner";
import { MotionProvider } from "@/components/motion";
import { Toaster } from "@/components/ui/sonner";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <AccessibilityProvider>
      <MotionProvider>
        <ConsentBanner />
        {children}
        <Toaster />
      </MotionProvider>
    </AccessibilityProvider>
  );
}
