"use client";

import type { ReactNode } from "react";

import { SurfaceProviders } from "./surface-providers";

import { AuthInitialization } from "@/components/auth/AuthInitialization";
import { PublicAnalytics } from "@/components/common/PublicAnalytics";

/**
 * Auth state and visual behavior without PWA or scroll. Page views count here
 * for anyone who already accepted analytics; these pages ask no one.
 */
export function AuthProviders({ children }: { children: ReactNode }) {
  return (
    <AuthInitialization>
      <SurfaceProviders>
        <PublicAnalytics />
        {children}
      </SurfaceProviders>
    </AuthInitialization>
  );
}
