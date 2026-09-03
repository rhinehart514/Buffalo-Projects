"use client";

import type { ReactNode } from "react";

import { Card, Shell } from "../VouchShell";

import { Skeleton } from "@/components/ui/Skeleton";

interface Props {
  glow: ReactNode;
}

export function VouchLoadingState({ glow }: Props) {
  return (
    <Shell glow={glow}>
      <div className="mb-6 flex flex-col items-center">
        <Skeleton variant="avatar" className="size-[72px]" />
        <Skeleton variant="text" className="mt-3 h-4 w-32 rounded-full" />
      </div>
      <Card>
        <div className="flex flex-col gap-5">
          <Skeleton variant="text" className="h-5 w-2/3" />
          <Skeleton variant="text" className="h-3 w-full" />
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="row" className="h-10" />
        </div>
      </Card>
    </Shell>
  );
}
