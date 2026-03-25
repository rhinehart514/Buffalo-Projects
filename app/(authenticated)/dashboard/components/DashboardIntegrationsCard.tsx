"use client";

import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconWorld,
  IconCheck,
  IconCircleDashed,
} from "@tabler/icons-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { ComingSoon } from "@/components/ui-next/ComingSoon";
import type { Builder } from "@/types/accelerator";

interface DashboardIntegrationsCardProps {
  builder: Builder;
}

function IntegrationRow({
  connected,
  icon,
  label,
  detail,
}: {
  connected: boolean;
  icon: ReactNode;
  label: string;
  detail?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className={connected ? "text-success" : "text-muted-foreground/40"}>
        {connected ? <IconCheck size={16} /> : <IconCircleDashed size={16} />}
      </span>
      <span className="text-muted-foreground">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-foreground">{label}</p>
        {detail && (
          <p className="text-[10px] text-muted-foreground truncate">{detail}</p>
        )}
      </div>
    </div>
  );
}

export function DashboardIntegrationsCard({
  builder,
}: DashboardIntegrationsCardProps) {
  const hasGithub = !!builder.githubUsername?.trim();
  const hasUrl = !!builder.projectUrl?.trim();

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Integrations</h3>
        <Link
          href="/dashboard/settings"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          Settings &rarr;
        </Link>
      </div>

      <div className="space-y-3">
        <IntegrationRow
          connected={hasGithub}
          icon={<IconBrandGithub size={16} />}
          label={hasGithub ? "GitHub connected" : "Connect GitHub"}
          detail={
            hasGithub
              ? `@${builder.githubUsername}`
              : "Auto-update tech stack & activity"
          }
        />
        <IntegrationRow
          connected={true}
          icon={<IconBrandLinkedin size={16} />}
          label="LinkedIn connected"
          detail="Signed in via LinkedIn"
        />
        <IntegrationRow
          connected={hasUrl}
          icon={<IconWorld size={16} />}
          label={hasUrl ? "URL monitored" : "Set a URL to monitor"}
          detail={
            hasUrl ? builder.projectUrl : "We'll check if your site is live"
          }
        />
      </div>

      <div className="space-y-1">
        <ComingSoon label="Deploy detection" />
        <ComingSoon label="Auto-narrative generation" />
      </div>
    </div>
  );
}
