"use client";

import type { ReactNode } from "react";

import { Card, Shell } from "../VouchShell";

interface Props {
  glow: ReactNode;
}

export function VouchLoadingState({ glow }: Props) {
  return (
    <Shell glow={glow}>
      <div className="mb-6 flex flex-col items-center">
        <div className="h-[72px] w-[72px] animate-pulse rounded-full bg-glass-fill-elevated" />
        <div className="mt-3 h-4 w-32 animate-pulse rounded-full bg-glass-fill-elevated" />
      </div>
      <Card>
        <div className="space-y-5">
          <div className="h-5 w-2/3 animate-pulse rounded bg-glass-fill-elevated" />
          <div className="h-3 w-full animate-pulse rounded bg-glass-fill" />
          <div className="h-24 animate-pulse rounded-xl bg-glass-fill" />
          <div className="h-24 animate-pulse rounded-xl bg-glass-fill" />
          <div className="h-10 animate-pulse rounded-xl bg-glass-fill-elevated" />
        </div>
      </Card>
    </Shell>
  );
}
