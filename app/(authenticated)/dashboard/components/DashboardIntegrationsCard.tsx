"use client";

import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconBrandVercel,
  IconBrandMedium,
  IconPackage,
  IconCheck,
  IconCircleDashed,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import type { ReactNode } from "react";
import { useState, useCallback } from "react";

import { liftHover } from "@/lib/animations";
import type { Builder } from "@/types/accelerator";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

interface DashboardIntegrationsCardProps {
  builder: Builder;
}

function IntegrationRow({
  connected,
  icon,
  label,
  detail,
  onClick,
  disabled,
}: {
  connected: boolean;
  icon: ReactNode;
  label: string;
  detail?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const Wrapper = onClick && !disabled ? "button" : "div";
  return (
    <Wrapper
      className={`flex items-center gap-3 w-full text-left ${
        onClick && !disabled
          ? "cursor-pointer hover:bg-secondary/50 -mx-2 px-2 py-1 rounded-lg transition-colors"
          : ""
      } ${disabled ? "opacity-40" : ""}`}
      onClick={onClick && !disabled ? onClick : undefined}
    >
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
    </Wrapper>
  );
}

export function DashboardIntegrationsCard({
  builder,
}: DashboardIntegrationsCardProps) {
  const hasGithub = !!builder.githubUsername?.trim();
  const hasUrl = !!builder.projectUrl?.trim();
  const [connecting, setConnecting] = useState(false);

  const commitsThisWeek = builder.githubStats?.commitActivity?.[51] ?? 0;

  const handleConnectGithub = useCallback(() => {
    setConnecting(true);
    getIdToken()
      .then(async (token) => {
        if (!token) {
          setConnecting(false);
          return;
        }
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        setConnecting(false);
      })
      .catch(() => {
        setConnecting(false);
      });
  }, []);

  // Count connected integrations
  const connectedCount = [hasGithub, true /* LinkedIn */, hasUrl].filter(
    Boolean,
  ).length;
  const totalCount = 5;

  return (
    <m.div
      {...liftHover}
      className="rounded-xl border border-border bg-card p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Integrations</h3>
        <Link
          href="/dashboard/settings"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          Manage &rarr;
        </Link>
      </div>

      <div className="space-y-2">
        <IntegrationRow
          connected={hasGithub}
          icon={<IconBrandGithub size={16} />}
          label={
            hasGithub ? `GitHub · @${builder.githubUsername}` : "Connect GitHub"
          }
          detail={
            hasGithub
              ? `${commitsThisWeek} commit${commitsThisWeek !== 1 ? "s" : ""}/week`
              : "Auto-log commits & releases"
          }
          onClick={!hasGithub ? handleConnectGithub : undefined}
          disabled={connecting}
        />
        <IntegrationRow
          connected={true}
          icon={<IconBrandLinkedin size={16} />}
          label="LinkedIn"
          detail="Connected via sign-in"
        />
        <IntegrationRow
          connected={false}
          icon={<IconBrandVercel size={16} />}
          label="Vercel"
          detail="Auto-track your deploys"
          disabled
        />
        <IntegrationRow
          connected={false}
          icon={<IconBrandMedium size={16} />}
          label="Dev.to"
          detail="Show your published writing"
          disabled
        />
        <IntegrationRow
          connected={false}
          icon={<IconPackage size={16} />}
          label="npm"
          detail="Show package downloads"
          disabled
        />
      </div>

      <p className="text-[10px] text-muted-foreground/60 pt-1 border-t border-border/50">
        Connected: {connectedCount} of {totalCount}
      </p>
    </m.div>
  );
}
