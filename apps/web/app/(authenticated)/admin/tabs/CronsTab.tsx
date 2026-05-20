"use client";

import { Play, ScrollText } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ADMIN_PANEL_CLASS, formatTimestamp } from "../components/AdminAtoms";

import { Chip, StatusDot } from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

interface AdminCron {
  name: string;
  path: string;
  schedule: string;
  lastRun: string | null;
  lastStatus: "ok" | "error" | null;
}

export function CronsTab() {
  const [crons, setCrons] = useState<AdminCron[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/crons", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        ok: boolean;
        data?: { crons: AdminCron[] };
      };
      setCrons(json.data?.crons ?? []);
    } catch (err) {
      logger.error("Failed to load admin/crons:", err);
      setError("Failed to load crons");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runNow = async (name: string) => {
    setRunning((prev) => new Set(prev).add(name));
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error("Not authenticated");
      }
      const res = await fetch(`/api/admin/crons/${name}/run`, {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      toast.success(`Ran ${name}`);
      await load();
    } catch (err) {
      logger.error(`Failed to run cron ${name}:`, err);
      toast.error("Cron run failed.");
    } finally {
      setRunning((prev) => {
        const next = new Set(prev);
        next.delete(name);
        return next;
      });
    }
  };

  return (
    <section className={ADMIN_PANEL_CLASS}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">Cron jobs</h2>
        <span className="text-xs text-foreground-secondary">
          {crons.length} registered
        </span>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-foreground-secondary">
          Loading...
        </p>
      ) : error ? (
        <p className="py-10 text-center text-sm text-destructive">{error}</p>
      ) : crons.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <ScrollText
            size={32}
            strokeWidth={1.5}
            className="text-foreground-secondary"
            aria-hidden
          />
          <p className="text-sm text-foreground-secondary">
            No cron jobs registered.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-glass-border/60">
          {crons.map((c) => {
            const isRunning = running.has(c.name);
            const dotStatus =
              c.lastStatus === "ok"
                ? "online"
                : c.lastStatus === "error"
                  ? "busy"
                  : "offline";
            return (
              <li
                key={c.name}
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {c.name}
                    </span>
                    <Chip variant="default" size="sm" animated={false}>
                      {c.schedule}
                    </Chip>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-foreground-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <StatusDot status={dotStatus} size="sm" />
                      <span>
                        {c.lastRun
                          ? `Last run ${formatTimestamp(c.lastRun)}`
                          : "Never run"}
                        {c.lastStatus ? ` · ${c.lastStatus}` : ""}
                      </span>
                    </span>
                    <span className="text-foreground-tertiary">{c.path}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runNow(c.name)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-md border border-glass-border px-3 text-xs font-medium text-foreground-secondary transition-colors",
                    "hover:bg-glass-fill-elevated hover:text-foreground",
                    isRunning && "cursor-not-allowed opacity-50",
                  )}
                >
                  <Play size={14} strokeWidth={1.5} />
                  {isRunning ? "Running..." : "Run now"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
