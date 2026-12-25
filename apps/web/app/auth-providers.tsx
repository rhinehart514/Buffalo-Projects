"use client";

import type { ReactNode } from "react";

import { SurfaceProviders } from "./surface-providers";

import { AuthInitialization } from "@/components/auth/AuthInitialization";
import { PublicAnalytics } from "@/components/common/PublicAnalytics";

/**
 * Sign-in state for the pages that sign someone in or approve an agent. Page
 * views count here for anyone who already accepted analytics; unlike the rest
 * of the site (Providers), these pages ask no one.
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
