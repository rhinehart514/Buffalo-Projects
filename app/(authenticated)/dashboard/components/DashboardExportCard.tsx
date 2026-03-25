"use client";

import { IconDownload, IconCopy, IconCheck } from "@tabler/icons-react";
import { useState } from "react";

import { ComingSoon } from "@/components/ui-next/ComingSoon";

interface DashboardExportCardProps {
  handle: string;
}

export function DashboardExportCard({ handle }: DashboardExportCardProps) {
  const [badgeCopied, setBadgeCopied] = useState(false);

  const badgeHtml = `<a href="https://buffaloprojects.com/b/${handle}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:6px;border:1px solid #e5e5e5;font-size:12px;font-family:system-ui;color:#666;text-decoration:none">Built with Buffalo</a>`;

  const handleCopyBadge = async () => {
    try {
      await navigator.clipboard.writeText(badgeHtml);
      setBadgeCopied(true);
      setTimeout(() => setBadgeCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <IconDownload size={16} className="text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">
          Export & Badges
        </h3>
      </div>

      <button
        onClick={() => void handleCopyBadge()}
        className="w-full flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-border-hover transition-all"
      >
        {badgeCopied ? <IconCheck size={14} /> : <IconCopy size={14} />}
        {badgeCopied ? "Copied!" : 'Copy "Built with Buffalo" badge'}
      </button>

      <div className="space-y-1">
        <ComingSoon label="PDF export" />
        <ComingSoon label="AI context export" />
      </div>
    </div>
  );
}
