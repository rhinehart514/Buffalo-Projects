"use client";

import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useEffect } from "react";
import type { ReactNode } from "react";

import { SurfaceProviders } from "./surface-providers";

import ConsentBanner from "@/components/common/ConsentBanner";
import { VercelWebAnalytics } from "@/components/common/VercelWebAnalytics";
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
      <SurfaceProviders>
        <ConsentBanner />
        <VercelWebAnalytics />
        {children}
      </SurfaceProviders>
    </NuqsAdapter>
  );
}
