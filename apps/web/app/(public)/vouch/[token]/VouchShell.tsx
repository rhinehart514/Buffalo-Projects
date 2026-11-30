"use client";

import type { ReactNode } from "react";

import { Plate } from "@/components/ui/Plate";
import { Link2Off } from "@/icons";

export function Shell({
  children,
  glow,
}: {
  children: ReactNode;
  glow?: ReactNode;
}) {
  return (
    <div className="relative -mt-[var(--layout-nav-offset)] flex min-h-svh items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      {glow}
      <div className="relative z-10 w-full max-w-110">{children}</div>
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <Plate radius="lg" padding="xl">
      {children}
    </Plate>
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
            className="text-ink-3"
            aria-hidden
          />
          <div className="flex flex-col gap-2">
            <h1 className="font-sans text-title font-medium text-ink">
              {title}
            </h1>
            <p className="max-w-sm text-body leading-body text-ink-2">
              {children}
            </p>
          </div>
          {action}
        </div>
      </Card>
    </Shell>
  );
}
