"use client";

import { ScrollText } from "lucide-react";
import { useEffect, useState } from "react";

import { ADMIN_PANEL_CLASS, formatTimestamp } from "../components/AdminAtoms";

import { Chip } from "@/components/ui/Chip";
import { Filter } from "@/components/ui/Filter";
import { getIdToken } from "@/lib/getIdToken";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

interface AdminLog {
  id: string;
  category: string | null;
  level: string;
  message: string;
  createdAt: string | null;
}

type LogCategory = "auth" | "cron" | "webhook" | "error";

const LEVEL_COLORS: Record<string, string> = {
  error: "bg-destructive/15 text-destructive border-destructive/30",
  warn: "bg-warning/15 text-warning border-warning/30",
  warning: "bg-warning/15 text-warning border-warning/30",
  info: "bg-muted text-foreground border-border",
  debug: "bg-muted text-foreground-secondary border-border",
};

export function LogsTab() {
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<LogCategory | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setError("Not authenticated");
          return;
        }
        const url = category
          ? `/api/admin/logs?category=${category}`
          : "/api/admin/logs";
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          ok: boolean;
          data?: { logs: AdminLog[] };
        };
        setLogs(json.data?.logs ?? []);
      } catch (err) {
        logger.error("Failed to load admin/logs:", err);
        setError("Failed to load logs");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [category]);

  const categories: LogCategory[] = ["auth", "cron", "webhook", "error"];

  return (
    <section className={ADMIN_PANEL_CLASS}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">
          Admin activity log
        </h2>
        <div className="flex flex-wrap gap-2">
          <Filter
            type="button"
            size="sm"
            tone="quiet"
            active={category === null}
            onClick={() => setCategory(null)}
          >
            All
          </Filter>
          {categories.map((c) => (
            <Filter
              key={c}
              type="button"
              size="sm"
              tone="quiet"
              active={category === c}
              onClick={() => setCategory(c)}
              className="capitalize"
            >
              {c}
            </Filter>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-foreground-secondary">
          Loading...
        </p>
      ) : error ? (
        <p className="py-10 text-center text-sm text-destructive">{error}</p>
      ) : logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <ScrollText
            size={32}
            strokeWidth={1.5}
            className="text-foreground-secondary"
            aria-hidden
          />
          <p className="text-sm text-foreground-secondary">
            No log entries match your filters.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border/60">
          {logs.map((log) => {
            const levelClass = LEVEL_COLORS[log.level] ?? LEVEL_COLORS["info"]!;
            return (
              <li
                key={log.id}
                className="flex items-start gap-3 py-2.5 text-sm"
              >
                <span
                  className={cn(
                    "inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[10px] font-bold uppercase tracking-wider",
                    levelClass,
                  )}
                >
                  {log.level}
                </span>
                {log.category && (
                  <Chip variant="default" size="sm" animated={false}>
                    {log.category}
                  </Chip>
                )}
                <p className="min-w-0 flex-1 truncate text-foreground">
                  {log.message}
                </p>
                <span className="shrink-0 text-xs text-foreground-secondary">
                  {formatTimestamp(log.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
