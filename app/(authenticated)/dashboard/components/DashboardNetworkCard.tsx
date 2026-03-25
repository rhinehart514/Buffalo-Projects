"use client";

import { IconUsers } from "@tabler/icons-react";

import { ComingSoon } from "@/components/ui-next/ComingSoon";

export function DashboardNetworkCard() {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <IconUsers size={16} className="text-muted-foreground/40" />
        <h3 className="text-sm font-semibold text-muted-foreground">
          Your Network
        </h3>
      </div>

      <p className="text-xs text-muted-foreground/60">
        Connect with other builders, find mentors, and start collaborations.
      </p>

      <div className="space-y-1">
        <ComingSoon label="Pod connections" />
        <ComingSoon label="Mentor matching" />
        <ComingSoon label="Collaborations" />
      </div>
    </div>
  );
}
