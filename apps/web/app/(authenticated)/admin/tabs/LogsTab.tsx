"use client";

import { useCallback, useEffect, useState } from "react";

import {
  AdminStatus,
  AdminToolbar,
  formatTimestamp,
} from "../components/AdminAtoms";

import { FilterToggleGroup } from "@/components/ui/Filter";
import { Tag } from "@/components/ui/Tag";
import { Toggle } from "@/components/ui/toggle";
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

function levelTone(level: string): "danger" | "warning" | "muted" {
  if (level === "error") {
    return "danger";
  }
  if (level === "warn" || level === "warning") {
    return "warning";
  }
  return "muted";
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
    <div
      className="grid min-w-0 gap-2 font-sans"
      aria-busy={loading || undefined}
    >
      <AdminToolbar
        controls={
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
        }
      >
        {loading ? "" : `${logs.length} entries`}
      </AdminToolbar>

      {loading ? (
        <AdminStatus kind="loading">Loading activity…</AdminStatus>
      ) : error ? (
        <AdminStatus kind="error" onRetry={() => void load()}>
          {error}
        </AdminStatus>
      ) : logs.length === 0 ? (
        <AdminStatus kind="empty">
          No log entries match your filters.
        </AdminStatus>
      ) : (
        <ul className="border-t border-line">
          {logs.map((log) => {
            return (
              <li
                key={log.id}
                className="flex items-center gap-3 border-b border-line py-2 text-body"
              >
                <Tag tone={levelTone(log.level)} size="sm">
                  {log.level}
                </Tag>
                {log.category && <Tag size="sm">{log.category}</Tag>}
                <p className="min-w-0 flex-1 truncate text-ink">
                  {log.message}
                </p>
                <span className="shrink-0 text-meta whitespace-nowrap text-ink-3">
                  {formatTimestamp(log.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
