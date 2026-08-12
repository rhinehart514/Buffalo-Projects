"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";

import { SurfaceProviders } from "./surface-providers";

import { useAuthStore } from "@/stores/authStore";

/** Auth state and visual behavior without workspace analytics, PWA, or scroll. */
export function AuthProviders({ children }: { children: ReactNode }) {
  const initialize = useAuthStore((state) => state.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return <SurfaceProviders>{children}</SurfaceProviders>;
}
