"use client";

import { IconBrandGithub } from "@tabler/icons-react";
import { useState, useCallback } from "react";

import type { Builder } from "@/types/accelerator";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

function relativeTime(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) {
    return "just now";
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  return `${Math.floor(diffDays / 7)}w ago`;
}

interface Props {
  builder: Builder;
}

export function GitHubHeartbeatCard({ builder }: Props) {
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState(
    builder.githubStats?.syncedAt ?? null,
  );

  const stats = builder.githubStats;
  const isConnected = !!builder.githubUsername;

  const handleSync = useCallback(() => {
    setSyncing(true);
    setSyncError(null);
    getIdToken()
      .then(async (token) => {
        if (!token) {
          setSyncError("Not authenticated");
          return;
        }
        const res = await fetch("/api/github/sync", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as {
          ok?: boolean;
          syncedAt?: string;
          error?: string;
          reconnectUrl?: string;
        };
        if (data.ok && data.syncedAt) {
          setLastSynced(data.syncedAt);
        } else if (data.error === "token_revoked") {
          setSyncError("Token revoked — reconnect GitHub");
        } else {
          setSyncError(data.error ?? "Sync failed");
        }
      })
      .catch(() => {
        setSyncError("Sync failed");
      })
      .finally(() => {
        setSyncing(false);
      });
  }, []);

  const [connecting, setConnecting] = useState(false);

  const handleConnect = useCallback(() => {
    setConnecting(true);
    getIdToken()
      .then(async (token) => {
        if (!token) {
          setSyncError("Not authenticated");
          setConnecting(false);
          return;
        }
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as {
          url?: string;
          error?: string;
        };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        setSyncError(data.error ?? "Could not connect");
        setConnecting(false);
      })
      .catch(() => {
        setSyncError("Connection failed");
        setConnecting(false);
      });
  }, []);

  // Not connected — show CTA
  if (!isConnected) {
    return (
      <button
        onClick={handleConnect}
        disabled={connecting}
        className="block w-full rounded-xl border border-border bg-card p-5 hover:border-foreground/10 transition-colors text-left disabled:opacity-50"
      >
        <div className="flex items-center gap-3">
          <IconBrandGithub size={20} className="text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">
              {connecting ? "Connecting..." : "Connect GitHub"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Auto-populate your project page from your git history
            </p>
            {syncError && (
              <p className="text-xs text-red-500 mt-0.5">{syncError}</p>
            )}
          </div>
        </div>
      </button>
    );
  }

  // Connected — show heartbeat
  const commitsThisWeek = stats?.commitActivity?.[51] ?? 0;
  const commitsThisMonth =
    stats?.commitActivity?.slice(48).reduce((a, b) => a + b, 0) ?? 0;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <IconBrandGithub size={20} className="text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">
              {commitsThisWeek} commit{commitsThisWeek !== 1 ? "s" : ""} this
              week
              <span className="text-muted-foreground font-normal">
                {" "}
                · {commitsThisMonth} this month
              </span>
            </p>
            <p className="text-[10px] text-foreground/30 mt-0.5">
              {lastSynced
                ? `Synced ${relativeTime(lastSynced)}`
                : "Not synced yet"}
              {syncError && (
                <span className="text-red-500 ml-2">{syncError}</span>
              )}
            </p>
          </div>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="text-xs text-primary hover:text-primary/80 transition-colors disabled:opacity-50"
        >
          {syncing ? "Syncing..." : "Re-sync"}
        </button>
      </div>
    </div>
  );
}
