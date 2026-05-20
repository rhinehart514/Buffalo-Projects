"use client";

import type { ReactNode } from "react";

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
    <div
      className="rounded-card border border-glass-border bg-glass-fill p-8 shadow-2xl backdrop-blur-surface"
      style={{
        WebkitBackdropFilter: "blur(56px)",
      }}
    >
      {children}
    </div>
  );
}
