"use client";

import { useCallback, useEffect, useState } from "react";

import { ADMIN_PANEL_CLASS, formatTimestamp } from "../components/AdminAtoms";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FilterToggleGroup } from "@/components/ui/Filter";
import { Tag } from "@/components/ui/Tag";
import { Toggle } from "@/components/ui/toggle";
import { ScrollText } from "@/icons";
import { getIdToken } from "@/lib/http/getIdToken";
import { logger } from "@/utils/logger";

interface AdminLog {
  id: string;
  category: string | null;
  level: string;
  message: string;
  createdAt: string | null;
}

type LogCategory = "auth" | "cron" | "webhook" | "error";

function levelVariant(level: string): "destructive" | "warning" | "secondary" {
  if (level === "error") {
    return "destructive";
  }
  if (level === "warn" || level === "warning") {
    return "warning";
  }
  return "secondary";
}

export function LogsTab() {
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<LogCategory | null>(null);

  const load = useCallback(async () => {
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
  }, [category]);

  useEffect(() => {
    void load();
  }, [load]);

  const categories: LogCategory[] = ["auth", "cron", "webhook", "error"];

  return (
    <section className={`${ADMIN_PANEL_CLASS} font-sans`} aria-busy={loading}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">
          Admin activity log
        </h2>
        <FilterToggleGroup
          value={category ?? "all"}
          onValueChange={(next) => setCategory(next === "all" ? null : next)}
        >
          <Toggle variant="filter" value="all" type="button" size="sm">
            All
          </Toggle>
          {categories.map((c) => (
            <Toggle
              variant="filter"
              key={c}
              value={c}
              type="button"
              size="sm"
              className="capitalize"
            >
              {c}
            </Toggle>
          ))}
        </FilterToggleGroup>
      </div>

      {loading ? (
        <p
          role="status"
          className="py-10 text-center text-sm text-foreground-secondary"
        >
          Loading activity…
        </p>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void load()}
          >
            Try again
          </Button>
        </div>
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
            return (
              <li
                key={log.id}
                className="flex flex-wrap items-start gap-3 py-3 text-sm"
              >
                <Badge
                  variant={levelVariant(log.level)}
                  appearance="light"
                  size="sm"
                >
                  {log.level}
                </Badge>
                {log.category && <Tag size="sm">{log.category}</Tag>}
                <p className="min-w-0 flex-1 truncate text-foreground">
                  {log.message}
                </p>
                <span className="shrink-0 text-xs text-foreground-secondary sm:ml-auto">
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
