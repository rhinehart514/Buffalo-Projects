"use client";

import { useEffect, type ReactNode } from "react";

import { useAuthStore } from "@/stores/authStore";

export function AuthInitialization({ children }: { children: ReactNode }) {
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    void initialize();
  }, [initialize]);
  return children;
}
