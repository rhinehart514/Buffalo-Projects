"use client";

import { m } from "framer-motion";

import { staggerItem } from "@/lib/animations";

interface OpportunityPreviewCardProps {
  type: string;
  title: string;
  org: string;
}

const TYPE_COLORS: Record<string, string> = {
  internship: "text-blue-400 bg-blue-400/10 border-blue-400/20",
  job: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  grant: "text-amber-400 bg-amber-400/10 border-amber-400/20",
};

export function OpportunityPreviewCard({
  type,
  title,
  org,
}: OpportunityPreviewCardProps) {
  return (
    <m.div
      variants={staggerItem}
      className="relative rounded-xl border border-border bg-card p-5 overflow-hidden hover:border-foreground/10 transition-colors"
    >
      {/* Blurred content */}
      <div
        className="blur-[4px] select-none pointer-events-none"
        aria-hidden="true"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{org}</p>
          </div>
          <span
            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              TYPE_COLORS[type] ??
              "text-muted-foreground bg-secondary border-border"
            }`}
          >
            {type}
          </span>
        </div>
        <div className="flex gap-2 mt-3">
          <div className="h-5 w-12 rounded bg-secondary" />
          <div className="h-5 w-16 rounded bg-secondary" />
          <div className="h-5 w-10 rounded bg-secondary" />
        </div>
      </div>

      {/* Overlay */}
      <div
        className="absolute inset-0 flex items-center justify-center bg-background/20"
        role="status"
        aria-label={`${title} opportunity — coming soon`}
      >
        <span className="rounded-full bg-card border border-border px-3 py-1.5 text-[10px] font-medium text-muted-foreground shadow-sm">
          Coming soon
        </span>
      </div>
    </m.div>
  );
}
