"use client";

import { IconHeart } from "@tabler/icons-react";
import { useState } from "react";

import { ComingSoon } from "@/components/ui-next/ComingSoon";

interface DashboardVouchCardProps {
  handle: string;
  vouchCount: number;
}

export function DashboardVouchCard({
  handle,
  vouchCount,
}: DashboardVouchCardProps) {
  const [copied, setCopied] = useState(false);

  const vouchUrl = `https://buffaloprojects.com/b/${handle}?vouch=true`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(vouchUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: do nothing
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <IconHeart size={16} className="text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">Vouches</h3>
      </div>

      <p className="text-2xl font-bold text-foreground">
        {vouchCount}
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          {vouchCount === 1 ? "vouch" : "vouches"}
        </span>
      </p>

      <button
        onClick={() => void handleCopyLink()}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-border-hover transition-all text-left"
      >
        {copied ? "Link copied!" : "Copy vouch link to share"}
      </button>

      <ComingSoon label="Vouch display on proof page" />
    </div>
  );
}
