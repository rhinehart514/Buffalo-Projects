"use client";

import type { ReactNode } from "react";

import { Card as SystemCard } from "@/components/ui/Card";
import { Link2Off } from "@/icons";

export function Shell({
  children,
  glow,
}: {
  children: ReactNode;
  glow?: ReactNode;
}) {
  return (
    <div className="relative -mt-[var(--bp-public-nav-offset)] flex min-h-screen items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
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

export function MessageState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Shell>
      <Card>
        <div className="flex flex-col items-center gap-4 text-center">
          <Link2Off
            size={24}
            strokeWidth={1.5}
            className="text-foreground-tertiary"
            aria-hidden
          />
          <div className="flex flex-col gap-2">
            <h1 className="font-sans text-[18px] font-semibold text-foreground">
              {title}
            </h1>
            <p className="max-w-sm text-[14px] leading-relaxed text-foreground-secondary">
              {children}
            </p>
          </div>
          {action}
        </div>
      </Card>
    </Shell>
  );
}
