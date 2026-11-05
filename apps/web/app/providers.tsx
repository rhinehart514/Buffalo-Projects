"use client";

import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

import { SurfaceProviders } from "./surface-providers";

import { AuthInitialization } from "@/components/auth/AuthInitialization";
import ConsentBanner from "@/components/common/ConsentBanner";
import { VercelWebAnalytics } from "@/components/common/VercelWebAnalytics";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <NuqsAdapter>
      <AuthInitialization>
        <SurfaceProviders>
          <ConsentBanner />
          <VercelWebAnalytics />
          {children}
        </SurfaceProviders>
      </AuthInitialization>
    </NuqsAdapter>
  );
}
