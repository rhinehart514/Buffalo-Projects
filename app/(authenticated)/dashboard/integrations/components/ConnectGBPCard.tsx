"use client";

import { IconBuildingStore, IconClock } from "@tabler/icons-react";

export function ConnectGBPCard() {
  return (
    <div className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <IconBuildingStore size={24} className="text-primary" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Google Business Profile
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-500">
              <IconClock size={10} stroke={2} />
              Coming Soon
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Auto-update your project page with reviews, ratings, and customer
            engagement from Google.
          </p>
        </div>
      </div>

      <div className="rounded-lg bg-muted/50 p-4 space-y-2.5">
        <p className="text-xs font-medium text-foreground">
          What you&apos;ll get:
        </p>
        <ul className="text-xs text-muted-foreground space-y-1.5">
          <li className="flex items-start gap-2">
            <span className="text-primary mt-0.5 shrink-0">&#x2022;</span>
            Live review feed on your project page
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary mt-0.5 shrink-0">&#x2022;</span>
            Star rating and review count auto-synced
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary mt-0.5 shrink-0">&#x2022;</span>
            Weekly engagement metrics — clicks, calls, directions
          </li>
        </ul>
      </div>

      <p className="text-[10px] text-muted-foreground/60 text-center">
        For businesses with a Google Business Profile. We&apos;ll notify you
        when it&apos;s ready.
      </p>
    </div>
  );
}
