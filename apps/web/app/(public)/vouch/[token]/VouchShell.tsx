"use client";

import type { ReactNode } from "react";

import { Card as SystemCard } from "@/components/ui-next";

export function Shell({
  children,
  glow,
}: {
  children: ReactNode;
  glow?: ReactNode;
}) {
  return (
    <div className="relative -mt-14 flex min-h-screen items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      {glow}
      <div className="relative z-10 w-full max-w-[440px]">{children}</div>
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <SystemCard variant="panel" radius="lg" padding="xl">
      {children}
    </SystemCard>
  );
}
