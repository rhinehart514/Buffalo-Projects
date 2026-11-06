"use client";

import type { ReactNode } from "react";

import { SurfaceProviders } from "./surface-providers";

import { AuthInitialization } from "@/components/auth/AuthInitialization";

/** Auth state and visual behavior without workspace analytics, PWA, or scroll. */
export function AuthProviders({ children }: { children: ReactNode }) {
  return (
    <AuthInitialization>
      <SurfaceProviders>{children}</SurfaceProviders>
    </AuthInitialization>
  );
}
