"use client";

import { Link2Off } from "lucide-react";

import { Card, Shell } from "../VouchShell";

export function VouchAlreadySubmittedState() {
  return (
    <Shell>
      <Card>
        <div className="flex flex-col items-center text-center">
          <Link2Off
            size={24}
            strokeWidth={1.5}
            className="text-foreground-tertiary"
            aria-hidden
          />
          <h1 className="mt-4 font-sans text-[18px] font-semibold text-foreground">
            You already vouched for them.
          </h1>
          <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-foreground-secondary">
            We only accept one vouch per link. If you want to say more, reach
            out directly.
          </p>
        </div>
      </Card>
    </Shell>
  );
}
